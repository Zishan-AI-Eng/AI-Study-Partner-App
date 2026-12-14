import { NextResponse } from "next/server";
import { generateStudyGuide } from "@/lib/server/ai";
import { createUserDocumentWithQuiz, getUserDocuments } from "@/lib/server/db";
import { requireAuthUser } from "@/lib/server/http";
import { extractPdfText } from "@/lib/server/pdf";

export async function GET(request: Request) {
  const auth = await requireAuthUser();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") ?? undefined;
  const documents = await getUserDocuments(auth.user.id, query);
  return NextResponse.json({ documents });
}

export async function POST(request: Request) {
  const auth = await requireAuthUser();
  if (auth.error) return auth.error;

  try {
    const contentType = request.headers.get("content-type") ?? "";
    let title = "";
    let rawText = "";
    let sourceType: "pdf" | "text" = "text";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      title = String(formData.get("title") ?? "").trim();
      const file = formData.get("file");

      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Please attach a PDF file." }, { status: 400 });
      }
      if (file.type && file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
        return NextResponse.json({ error: "Please choose a PDF file." }, { status: 400 });
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      rawText = await extractPdfText(bytes);
      sourceType = "pdf";
    } else {
      const body = (await request.json().catch(() => null)) as {
        title?: string;
        content?: string;
      } | null;
      title = body?.title?.trim() ?? "";
      rawText = body?.content?.trim() ?? "";
      sourceType = "text";
    }

    if (!title) {
      return NextResponse.json({ error: "Please enter a study guide title." }, { status: 400 });
    }
    if (rawText.length < 30) {
      return NextResponse.json(
        { error: "Please provide at least 30 characters of study notes." },
        { status: 400 },
      );
    }

    const generated = await generateStudyGuide(title, rawText);
    const document = await createUserDocumentWithQuiz(auth.user.id, {
      title,
      content: rawText.slice(0, 25000),
      summary: generated.summary,
      keyPoints: generated.keyPoints,
      flashcards: generated.flashcards,
      questions: generated.questions,
      estimatedMinutes: generated.estimatedMinutes,
      sourceType,
      generator: generated.generator,
    });

    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to generate a study guide.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
