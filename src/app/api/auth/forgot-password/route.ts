import { NextResponse } from "next/server";
import { createPasswordReset } from "@/lib/server/db";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: string } | null;
  const email = body?.email?.trim().toLowerCase() ?? "";

  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  const reset = await createPasswordReset(email);
  const previewResetUrl = reset
    ? `/reset-password?token=${encodeURIComponent(reset.token)}`
    : null;

  return NextResponse.json({
    accepted: true,
    previewResetUrl,
  });
}
