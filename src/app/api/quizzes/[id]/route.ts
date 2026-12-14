import { NextResponse } from "next/server";
import { getUserQuizWithDocument } from "@/lib/server/db";
import { requireAuthUser } from "@/lib/server/http";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuthUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const payload = await getUserQuizWithDocument(auth.user.id, id);
  if (!payload) {
    return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
  }

  return NextResponse.json(payload);
}
