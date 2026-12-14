"use client";

import Link from "next/link";
import { ArrowLeft, Check, CheckCircle2, Clock3, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import confetti from "canvas-confetti";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { getQuiz, submitQuiz } from "@/lib/api";
import { Document, Quiz, Result } from "@/lib/types";
import { Button, Card, EmptyState, Modal, ProgressBar } from "@/components/ui";

function formatDuration(seconds: number): string {
  const safe = Math.max(1, Math.round(seconds));
  if (safe < 60) return `${safe}s`;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

export default function QuizPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [doc, setDoc] = useState<Document | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [current, setCurrent] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const startedAtRef = useRef<number>(0);
  const loading = loadedId !== id;

  useEffect(() => {
    let cancelled = false;
    getQuiz(id)
      .then((payload) => {
        if (cancelled) return;
        if (payload) {
          setQuiz(payload.quiz);
          setDoc(payload.document);
          setAnswers(payload.quiz.questions.map(() => -1));
          startedAtRef.current = Date.now();
        } else {
          setQuiz(null);
          setDoc(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQuiz(null);
          setDoc(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedId(id);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const submit = useCallback(async () => {
    if (!quiz || submitting) return;
    setConfirm(false);
    setSubmitting(true);
    const elapsedSeconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    try {
      const saved = await submitQuiz(quiz.id, answers, elapsedSeconds);
      setResult(saved);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to submit quiz.");
    } finally {
      setSubmitting(false);
    }
  }, [answers, quiz, submitting]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!quiz || result || confirm) return;
      const target = event.target as HTMLElement | null;
      const active = document.activeElement as HTMLElement | null;
      const tag = target?.tagName || active?.tagName || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (["1", "2", "3", "4"].includes(event.key)) {
        const answer = Number(event.key) - 1;
        setAnswers((prev) => prev.map((v, index) => (index === current ? answer : v)));
      }
      if (event.key === "Enter" && answers[current] >= 0) {
        if (current < quiz.questions.length - 1) {
          setCurrent((value) => value + 1);
        } else if (answers.some((a) => a < 0)) {
          setConfirm(true);
        } else {
          void submit();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [answers, confirm, current, quiz, result, submit]);

  if (loading) {
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--sky)] border-t-[var(--primary-dark)]" />
      </div>
    );
  }

  if (!quiz || !doc) {
    return (
      <EmptyState
        title="Quiz not found"
        description="This quiz may have been removed along with its study guide."
        action={
          <Link href="/documents">
            <Button>Back to library</Button>
          </Link>
        }
      />
    );
  }

  if (result) {
    return (
      <ResultScreen
        result={result}
        quiz={quiz}
        answers={answers}
        onRetry={() => {
          setResult(null);
          setAnswers(quiz.questions.map(() => -1));
          setCurrent(0);
          startedAtRef.current = Date.now();
        }}
        router={router}
      />
    );
  }

  const question = quiz.questions[current];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="quiz-mobile-screen mx-auto min-h-[calc(100dvh-4.5rem)] max-w-3xl space-y-5 pb-4 sm:space-y-7"
    >
      <div className="flex items-center justify-between gap-3">
        <Link
          href={`/documents/${doc.id}`}
          className="flex items-center gap-2 text-sm text-[var(--muted)] hover:text-[var(--primary-dark)]"
        >
          <ArrowLeft size={16} />
          Back to guide
        </Link>
        <span className="flex items-center gap-2 rounded-full border hairline bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--muted)]">
          <Clock3 size={14} />
          Focus mode
        </span>
      </div>

      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[var(--primary-dark)]">{doc.title}</p>
          <h1 className="mt-1 text-[clamp(1.75rem,5vw,2.25rem)] font-bold tracking-tight text-[var(--foreground)]">
            Knowledge check
          </h1>
        </div>
        <span className="shrink-0 text-sm font-semibold text-[var(--muted)]">
          Question {current + 1} of {quiz.questions.length}
        </span>
      </div>

      <ProgressBar value={((current + 1) / quiz.questions.length) * 100} />

      <Card className="p-4 sm:p-9">
        <p className="text-[clamp(1.25rem,4vw,1.75rem)] font-bold leading-8 text-[var(--foreground)]">
          {question.question}
        </p>
        <p className="mt-2 text-xs text-[var(--muted)]">
          Press 1–4 to answer · Enter to continue
        </p>

        <div className="mt-8 space-y-3">
          {question.options.map((option, index) => (
            <button
              type="button"
              key={`${question.id}-opt-${index}`}
              onClick={() =>
                setAnswers((prev) => prev.map((v, idx) => (idx === current ? index : v)))
              }
              className={`flex min-h-16 w-full items-center gap-4 rounded-2xl border p-4 text-left transition duration-200 hover:-translate-y-0.5 ${
                answers[current] === index
                  ? "border-[var(--primary)] bg-[var(--sky-soft)] ring-4 ring-[var(--sky-soft)] dark:bg-[var(--sky-deep)]/40"
                  : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--sky)]"
              }`}
            >
              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-bold ${
                  answers[current] === index
                    ? "bg-[var(--primary)] text-[var(--orange-button-text)]"
                    : "bg-[var(--surface-muted)] text-[var(--muted)]"
                }`}
              >
                {String.fromCharCode(65 + index)}
              </span>
              <span className="text-sm font-medium text-[var(--foreground)]">{option}</span>
            </button>
          ))}
        </div>

        <div className="sticky bottom-0 z-10 -mx-4 mt-7 flex items-center justify-between border-t hairline bg-[var(--surface)]/95 px-6 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
          <Button
            variant="secondary"
            disabled={current === 0}
            onClick={() => setCurrent((prev) => prev - 1)}
          >
            Previous
          </Button>

          {current === quiz.questions.length - 1 ? (
            <Button
              loading={submitting}
              onClick={() => (answers.some((a) => a < 0) ? setConfirm(true) : void submit())}
            >
              <CheckCircle2 size={17} />
              Submit Quiz
            </Button>
          ) : (
            <Button disabled={answers[current] < 0} onClick={() => setCurrent((prev) => prev + 1)}>
              Next
            </Button>
          )}
        </div>
      </Card>

      <div className="flex flex-wrap justify-center gap-2">
        {quiz.questions.map((item, index) => (
          <button
            type="button"
            key={item.id}
            onClick={() => setCurrent(index)}
            aria-label={`Question ${index + 1}`}
            className={`h-9 w-9 rounded-xl text-xs font-bold transition ${
              index === current
                ? "bg-[var(--primary)] text-[var(--orange-button-text)] shadow-lg shadow-[var(--sky-soft)]"
                : answers[index] >= 0
                  ? "bg-[var(--sky-soft)] text-[var(--primary-dark)] dark:bg-[var(--sky-deep)] dark:text-[var(--lilac)]"
                  : "bg-[var(--surface-muted)] text-[var(--muted)]"
            }`}
          >
            {index + 1}
          </button>
        ))}
      </div>

      {confirm && (
        <Modal title="Submit incomplete quiz?" onClose={() => setConfirm(false)}>
          <p className="text-sm leading-6 text-[var(--muted)]">
            You have unanswered questions. They will be marked incorrect if you submit now.
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirm(false)}>
              Keep practicing
            </Button>
            <Button loading={submitting} onClick={() => void submit()}>
              Submit anyway
            </Button>
          </div>
        </Modal>
      )}
    </motion.div>
  );
}

function ResultScreen({
  result,
  quiz,
  answers,
  onRetry,
  router,
}: {
  result: Result;
  quiz: Quiz;
  answers: number[];
  onRetry: () => void;
  router: ReturnType<typeof useRouter>;
}) {
  const pct = Math.round((result.score / result.total) * 100);
  const tone = pct >= 70 ? "green" : pct >= 40 ? "amber" : "rose";

  useEffect(() => {
    if (pct >= 70) {
      void confetti({
        particleCount: 100,
        spread: 65,
        origin: { y: 0.65 },
        colors: ["#059669", "#10B981", "#F97316"],
      });
    }
  }, [pct]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-auto max-w-4xl space-y-8"
    >
      <div className="text-center">
        <p className="text-sm font-semibold text-[var(--orange-text)]">Quiz complete</p>
        <h1 className="mt-2 text-[clamp(2rem,6vw,2.5rem)] font-bold tracking-tight text-[var(--foreground)]">
          Your results
        </h1>

        <div
          className={`mx-auto mt-8 grid h-44 w-44 place-items-center rounded-full border-[14px] ${
            tone === "green"
              ? "border-[var(--success)]"
              : tone === "amber"
                ? "border-[var(--warning)]"
                : "border-[var(--danger)]"
          }`}
        >
          <div>
            <p className="tabular-nums text-[clamp(1.75rem,5vw,2.25rem)] font-bold text-[var(--foreground)]">
              {result.score} / {result.total}
            </p>
            <p className="text-sm text-[var(--muted)]">{pct}%</p>
          </div>
        </div>

        <p className="mt-5 text-lg font-semibold text-[var(--foreground)]">
          {pct >= 70
            ? "Great job!"
            : pct >= 40
              ? "Good foundation — keep going."
              : "Every attempt is progress."}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5 text-center">
          <p className="text-2xl font-bold text-[var(--success)]">{result.score}</p>
          <p className="mt-1 text-xs text-[var(--muted)]">Correct</p>
        </Card>
        <Card className="p-5 text-center">
          <p className="text-2xl font-bold text-[var(--danger)]">{result.total - result.score}</p>
          <p className="mt-1 text-xs text-[var(--muted)]">To review</p>
        </Card>
        <Card className="p-5 text-center">
          <p className="text-2xl font-bold text-[var(--primary-dark)]">
            {formatDuration(result.durationSeconds)}
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">Time taken</p>
        </Card>
      </div>

      <Card className="divide-y hairline">
        <div className="p-6">
          <h2 className="text-lg font-bold text-[var(--foreground)]">Answer review</h2>
        </div>
        {quiz.questions.map((question, index) => {
          const correct = answers[index] === question.answerIndex;
          return (
            <div key={question.id} className="p-6">
              <div className="flex gap-3">
                <div className={`mt-1 ${correct ? "text-[var(--success)]" : "text-[var(--danger)]"}`}>
                  {correct ? <Check size={18} /> : <X size={18} />}
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-[var(--foreground)]">{question.question}</p>
                  <p className="mt-2 text-sm text-[var(--muted)]">
                    Your answer:{" "}
                    <span className={correct ? "text-[var(--success)]" : "text-[var(--danger)]"}>
                      {answers[index] >= 0 ? question.options[answers[index]] : "Not answered"}
                    </span>
                  </p>
                  {!correct && (
                    <p className="mt-1 text-sm text-[var(--success)]">
                      Correct answer: {question.options[question.answerIndex]}
                    </p>
                  )}
                  <p className="mt-3 rounded-xl bg-[var(--surface-muted)] p-3 text-sm leading-6 text-[var(--muted)]">
                    {question.explanation}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-center">
        <Button className="w-full sm:w-auto" variant="secondary" onClick={onRetry}>
          Retry Quiz
        </Button>
        <Button className="w-full sm:w-auto" onClick={() => router.push("/dashboard")}>
          Back to Dashboard
        </Button>
        <Link href="/history">
          <Button className="w-full sm:w-auto" variant="secondary">
            View History
          </Button>
        </Link>
      </div>
    </motion.div>
  );
}
