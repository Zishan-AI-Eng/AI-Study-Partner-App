import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/server/auth";
import { completePasswordReset, verifyPasswordResetToken } from "@/lib/server/db";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token")?.trim() ?? "";
  const valid = await verifyPasswordResetToken(token);
  return NextResponse.json({ valid });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    token?: string;
    newPassword?: string;
  } | null;

  const token = body?.token?.trim() ?? "";
  const newPassword = body?.newPassword ?? "";

  if (!token) {
    return NextResponse.json(
      { error: "This reset link is invalid or has expired." },
      { status: 400 },
    );
  }
  if (newPassword.length < 6) {
    return NextResponse.json(
      { error: "Password must be at least 6 characters." },
      { status: 400 },
    );
  }

  const { hash, salt } = hashPassword(newPassword);
  const updated = await completePasswordReset(token, hash, salt);
  if (!updated) {
    return NextResponse.json(
      { error: "This reset link is invalid or has expired." },
      { status: 400 },
    );
  }

  return NextResponse.json({ updated: true });
}
