import { Flashcard, Question } from "@/lib/types";

export type GeneratedStudyGuide = {
  summary: string;
  keyPoints: string[];
  flashcards: Flashcard[];
  questions: Question[];
  estimatedMinutes: number;
  generator: "gemini" | "openai" | "local";
};

const STOPWORDS = new Set([
  "the", "and", "for", "that", "this", "with", "from", "into", "about", "there", "their",
  "which", "when", "where", "while", "what", "who", "whom", "whose", "been", "being", "have",
  "has", "had", "does", "did", "done", "will", "would", "could", "should", "can", "may",
  "might", "must", "shall", "are", "was", "were", "not", "but", "only", "also", "more",
  "most", "many", "much", "some", "such", "than", "then", "them", "they", "these", "those",
  "each", "every", "other", "another", "between", "through", "during", "before", "after",
  "above", "below", "under", "over", "again", "further", "once", "here", "both", "very",
  "just", "because", "until", "while", "using", "used", "use", "make", "makes", "made",
  "based", "often", "usually", "helps", "help", "allows", "allow", "called", "known",
  "example", "examples", "including", "within", "without", "across", "around", "along",
]);

function normalizeWhitespace(input: string): string {
  return input
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

function splitSentences(text: string): string[] {
  const normalized = normalizeWhitespace(text).replace(/\n+/g, " ");
  const raw = normalized
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20);

  if (raw.length >= 2) return raw;

  return normalizeWhitespace(text)
    .split(/[\n;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12);
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w) && !/^\d+$/.test(w));
}

function stripTrailingPeriod(text: string): string {
  return text.trim().replace(/[.]+$/, "");
}

function ensureSentence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function capitalize(word: string): string {
  return word ? word[0].toUpperCase() + word.slice(1) : word;
}

function rotateOptions(
  correct: string,
  distractors: string[],
  targetIndex: number,
): { options: string[]; answerIndex: number } {
  const uniqueDistractors: string[] = [];
  for (const item of distractors) {
    const clean = item.trim();
    if (
      clean &&
      clean.toLowerCase() !== correct.toLowerCase() &&
      !uniqueDistractors.some((d) => d.toLowerCase() === clean.toLowerCase())
    ) {
      uniqueDistractors.push(clean);
    }
    if (uniqueDistractors.length === 3) break;
  }

  const fallbacks = [
    "Unrelated background noise outside the core topic",
    "Manual guesswork with no structured principle",
    "Hardware-only interrupts unrelated to this concept",
    "Random trial-and-error without defined rules",
  ];
  for (const fb of fallbacks) {
    if (uniqueDistractors.length === 3) break;
    if (
      fb.toLowerCase() !== correct.toLowerCase() &&
      !uniqueDistractors.some((d) => d.toLowerCase() === fb.toLowerCase())
    ) {
      uniqueDistractors.push(fb);
    }
  }

  const idx = ((targetIndex % 4) + 4) % 4;
  const options = new Array<string>(4);
  options[idx] = correct;
  let dIdx = 0;
  for (let i = 0; i < 4; i += 1) {
    if (i !== idx) {
      options[i] = uniqueDistractors[dIdx++];
    }
  }
  return { options, answerIndex: idx };
}

function findMatchingWordInSentence(sentence: string, keywords: string[]): string | null {
  for (const kw of keywords) {
    const regex = new RegExp(`\\b(${kw}[a-z-]*)\\b`, "i");
    const match = sentence.match(regex);
    if (match && match[1]) return match[1];
  }
  return null;
}

/**
 * Deterministic, offline NLP study-guide generator used as the zero-config engine
 * and as a resilient fallback when external LLM APIs are unavailable.
 */
export function generateLocalStudyGuide(title: string, rawText: string): GeneratedStudyGuide {
  const cleanTitle = title.trim() || "Study Notes";
  const sentences = splitSentences(rawText);
  const safeSentences =
    sentences.length > 0
      ? sentences
      : [
          `${cleanTitle} covers essential concepts, definitions, and practical applications from your study material.`,
        ];

  const freq = new Map<string, number>();
  for (const sentence of safeSentences) {
    for (const token of tokenize(sentence)) {
      freq.set(token, (freq.get(token) ?? 0) + 1);
    }
  }

  const rankedKeywords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .map(([word]) => word);

  const scoredSentences = safeSentences.map((sentence, originalIndex) => {
    const tokens = tokenize(sentence);
    const score =
      tokens.reduce((sum, token) => sum + (freq.get(token) ?? 0), 0) /
        Math.max(4, Math.sqrt(tokens.length)) +
      (originalIndex === 0 ? 1.5 : 0);
    return { sentence, originalIndex, score };
  });

  const topSentences = scoredSentences
    .slice()
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(5, safeSentences.length))
    .sort((a, b) => a.originalIndex - b.originalIndex)
    .map((item) => ensureSentence(item.sentence));

  const summary = topSentences.slice(0, 4).join(" ");

  const keyPoints = topSentences
    .slice(0, Math.min(5, topSentences.length))
    .map((s) => stripTrailingPeriod(s));

  while (keyPoints.length < 3) {
    const kw = rankedKeywords[keyPoints.length] ?? cleanTitle;
    keyPoints.push(`${capitalize(kw)} is a foundational idea highlighted in ${cleanTitle}`);
  }

  // Extract definition-like pairs and salient concept flashcards
  const flashcards: Flashcard[] = [];
  const defPattern = /^([A-Z][A-Za-z0-9\s-]{2,45}?)\s+(?:is|are|refers to|means|represents|describes|defines)\s+(.+)$/i;

  for (const sentence of safeSentences) {
    if (flashcards.length >= 4) break;
    const match = sentence.match(defPattern);
    if (match) {
      const subject = match[1].trim();
      const body = ensureSentence(match[2].trim());
      if (subject.split(/\s+/).length <= 6 && body.length >= 16) {
        flashcards.push({
          id: `fc-${flashcards.length + 1}`,
          front: `What is ${subject}?`,
          back: ensureSentence(sentence),
        });
      }
    }
  }

  for (let i = 0; i < rankedKeywords.length && flashcards.length < 4; i += 1) {
    const kw = rankedKeywords[i];
    const matchSentence = safeSentences.find(
      (s) =>
        new RegExp(`\\b${kw}\\b`, "i").test(s) &&
        !flashcards.some((fc) => fc.back.toLowerCase() === ensureSentence(s).toLowerCase()),
    );
    if (matchSentence) {
      flashcards.push({
        id: `fc-${flashcards.length + 1}`,
        front: `How does "${capitalize(kw)}" function in ${cleanTitle}?`,
        back: ensureSentence(matchSentence),
      });
    }
  }

  for (let i = 0; flashcards.length < 4; i += 1) {
    const point = keyPoints[i % keyPoints.length];
    flashcards.push({
      id: `fc-${flashcards.length + 1}`,
      front: `Key takeaway #${flashcards.length + 1} from ${cleanTitle}`,
      back: ensureSentence(point),
    });
  }

  // Generate 5 distinct MCQ questions with varied answer positions
  const questions: Question[] = [];
  const usedQuestions = new Set<string>();
  const targetAnswerIndices = [1, 3, 0, 2, 1];

  // Question Type 1: Cloze (fill-in-the-blank) questions from salient sentences
  for (let i = 0; i < safeSentences.length && questions.length < 3; i += 1) {
    const sentence = ensureSentence(safeSentences[i]);
    const matchWord = findMatchingWordInSentence(sentence, rankedKeywords);
    if (!matchWord) continue;

    const blanked = sentence.replace(new RegExp(`\\b${matchWord}\\b`, "i"), "________");
    if (blanked === sentence) continue;

    const distractors = rankedKeywords
      .filter((kw) => kw.toLowerCase() !== matchWord.toLowerCase())
      .slice(0, 8)
      .map((kw) => (/^[A-Z]/.test(matchWord) ? capitalize(kw) : kw));

    const prompt = `Complete the statement from "${cleanTitle}": "${blanked}"`;
    if (usedQuestions.has(prompt)) continue;
    usedQuestions.add(prompt);

    const { options, answerIndex } = rotateOptions(
      matchWord,
      distractors,
      targetAnswerIndices[questions.length],
    );
    questions.push({
      id: `q-${questions.length + 1}`,
      question: prompt,
      options,
      answerIndex,
      explanation: `From your notes: ${sentence}`,
    });
  }

  // Question Type 2: Statement recognition from key points
  for (let i = 0; i < keyPoints.length && questions.length < 5; i += 1) {
    const point = ensureSentence(keyPoints[i]);
    const topicHint = rankedKeywords[i] ? capitalize(rankedKeywords[i]) : cleanTitle;
    const prompt = `According to your notes on ${cleanTitle}, which statement accurately describes ${topicHint}?`;
    if (usedQuestions.has(prompt)) continue;
    usedQuestions.add(prompt);

    const distractors = [
      `${topicHint} is ignored because modern systems operate without structured rules.`,
      `${topicHint} only applies when all prior data has been permanently deleted.`,
      `${topicHint} prevents any form of evaluation or systematic organization.`,
    ];

    const { options, answerIndex } = rotateOptions(
      point,
      distractors,
      targetAnswerIndices[questions.length],
    );
    questions.push({
      id: `q-${questions.length + 1}`,
      question: prompt,
      options,
      answerIndex,
      explanation: `Your study guide states: ${point}`,
    });
  }

  // Ensure exactly 5 questions even on brief notes
  while (questions.length < 5) {
    const idx = questions.length;
    const kw = capitalize(rankedKeywords[idx % Math.max(1, rankedKeywords.length)] ?? cleanTitle);
    const reference = ensureSentence(safeSentences[idx % safeSentences.length]);
    const prompt = `Which core concept is emphasized in section ${idx + 1} of "${cleanTitle}"?`;
    const { options, answerIndex } = rotateOptions(
      `${kw}: ${stripTrailingPeriod(reference)}`,
      [
        "Unverified assumptions outside the uploaded notes",
        "Manual formatting unrelated to the core subject",
        "Skipping concept review and active recall altogether",
      ],
      targetAnswerIndices[idx],
    );
    questions.push({
      id: `q-${idx + 1}`,
      question: prompt,
      options,
      answerIndex,
      explanation: reference,
    });
  }

  return {
    summary,
    keyPoints,
    flashcards,
    questions,
    estimatedMinutes: Math.max(2, Math.ceil(questions.length * 0.8)),
    generator: "local",
  };
}

function parseAiJson(raw: string, generator: "gemini" | "openai"): GeneratedStudyGuide | null {
  try {
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(cleaned) as {
      summary?: unknown;
      keyPoints?: unknown;
      flashcards?: unknown;
      questions?: unknown;
    };

    if (typeof parsed.summary !== "string" || parsed.summary.trim().length < 20) return null;
    if (!Array.isArray(parsed.keyPoints) || parsed.keyPoints.length < 3) return null;
    if (!Array.isArray(parsed.flashcards) || parsed.flashcards.length < 3) return null;
    if (!Array.isArray(parsed.questions) || parsed.questions.length < 3) return null;

    const keyPoints = parsed.keyPoints
      .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      .slice(0, 6)
      .map(stripTrailingPeriod);

    const flashcards: Flashcard[] = parsed.flashcards
      .filter(
        (item): item is { front: string; back: string } =>
          Boolean(item) &&
          typeof (item as { front?: unknown }).front === "string" &&
          typeof (item as { back?: unknown }).back === "string",
      )
      .slice(0, 6)
      .map((item, idx) => ({
        id: `fc-${idx + 1}`,
        front: item.front.trim(),
        back: item.back.trim(),
      }));

    const questions: Question[] = parsed.questions
      .filter((item): item is { question: string; options: string[]; answerIndex: number; explanation: string } => {
        const candidate = item as Partial<Question> | null;
        return Boolean(
          candidate &&
            typeof candidate.question === "string" &&
            Array.isArray(candidate.options) &&
            candidate.options.length === 4 &&
            candidate.options.every((opt) => typeof opt === "string" && opt.trim().length > 0) &&
            typeof candidate.answerIndex === "number" &&
            candidate.answerIndex >= 0 &&
            candidate.answerIndex < 4 &&
            typeof candidate.explanation === "string",
        );
      })
      .slice(0, 8)
      .map((item, idx) => ({
        id: `q-${idx + 1}`,
        question: item.question.trim(),
        options: item.options.map((opt) => opt.trim()),
        answerIndex: item.answerIndex,
        explanation: item.explanation.trim(),
      }));

    if (keyPoints.length < 3 || flashcards.length < 3 || questions.length < 3) {
      return null;
    }

    return {
      summary: parsed.summary.trim(),
      keyPoints,
      flashcards,
      questions,
      estimatedMinutes: Math.max(2, Math.ceil(questions.length * 0.8)),
      generator,
    };
  } catch {
    return null;
  }
}

function buildPrompt(title: string, text: string): string {
  const excerpt = text.slice(0, 14000);
  return `You are StudyAI, an expert educational tutor. Analyze the following study notes titled "${title}" and return ONLY a valid JSON object matching this exact schema:
{
  "summary": "A clear 3-4 sentence synthesis of the material.",
  "keyPoints": ["4 to 5 concise bullet takeaways without trailing periods"],
  "flashcards": [
    { "front": "Focused recall question", "back": "Concise accurate answer" }
  ],
  "questions": [
    {
      "question": "Clear multiple-choice question grounded in the notes",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answerIndex": 0,
      "explanation": "Why the correct option is right based on the notes"
    }
  ]
}
Requirements:
- Provide 4 flashcards and 5 multiple-choice questions.
- Vary answerIndex across 0, 1, 2, and 3.
- Make all 4 options plausible and distinct.

Notes:
"""
${excerpt}
"""`;
}

/**
 * Generates a structured study guide using Gemini, OpenAI, or the local NLP engine.
 */
export async function generateStudyGuide(
  title: string,
  rawText: string,
): Promise<GeneratedStudyGuide> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    try {
      const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: buildPrompt(title, rawText) }] }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.3,
            },
          }),
        },
      );
      if (response.ok) {
        const payload = (await response.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawJson = payload.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawJson) {
          const parsed = parseAiJson(rawJson, "gemini");
          if (parsed) return parsed;
        }
      }
    } catch {
      // Fall through to next provider or local NLP engine
    }
  }

  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    try {
      const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.3,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: "Return strictly valid JSON only." },
            { role: "user", content: buildPrompt(title, rawText) },
          ],
        }),
      });
      if (response.ok) {
        const payload = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const rawJson = payload.choices?.[0]?.message?.content;
        if (rawJson) {
          const parsed = parseAiJson(rawJson, "openai");
          if (parsed) return parsed;
        }
      }
    } catch {
      // Fall through to local NLP engine
    }
  }

  return generateLocalStudyGuide(title, rawText);
}
