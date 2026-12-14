import { NextResponse } from "next/server";
import { recordQuizResult } from "@/lib/server/db";
import { requireAuthUser } from "@/lib/server/http";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuthUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    answers?: unknown;
    durationSeconds?: unknown;
  } | null;

  if (!body || !Array.isArray(body.answers)) {
    return NextResponse.json({ error: "Answers array is required." }, { status: 400 });
  }

  const answers = body.answers.map((v) => (typeof v === "number" ? v : -1));
  const durationSeconds =
    typeof body.durationSeconds === "number" && Number.isFinite(body.durationSeconds)
      ? body.durationSeconds
      : 1;

  const result = await recordQuizResult(auth.user.id, id, answers, durationSeconds);
  if (!result) {
    return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
  }

  return NextResponse.json({ result }, { status: 201 });
}
