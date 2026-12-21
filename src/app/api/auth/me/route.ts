import { NextResponse } from "next/server";
import { getSessionClaims } from "@/lib/server/auth";
import { ensureSessionUserExists } from "@/lib/server/db";

export async function GET() {
  const claims = await getSessionClaims();
  if (!claims) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }
  const user = await ensureSessionUserExists(claims);
  if (!user) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }
  return NextResponse.json({ user });
}
