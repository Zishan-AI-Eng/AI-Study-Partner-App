import { NextResponse } from "next/server";
import { deleteUserDocument, getUserDocumentWithLastResult } from "@/lib/server/db";
import { requireAuthUser } from "@/lib/server/http";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuthUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const payload = await getUserDocumentWithLastResult(auth.user.id, id);
  if (!payload) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  return NextResponse.json(payload);
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuthUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const deleted = await deleteUserDocument(auth.user.id, id);
  if (!deleted) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  return NextResponse.json({ deleted: true });
}
