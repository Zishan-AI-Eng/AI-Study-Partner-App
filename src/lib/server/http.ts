import { NextResponse } from "next/server";
import { getSessionClaims } from "./auth";
import { ensureSessionUserExists } from "./db";
import { User } from "@/lib/types";

export async function requireAuthUser(): Promise<
  { user: User; error?: never } | { user?: never; error: NextResponse }
> {
  const claims = await getSessionClaims();
  if (!claims) {
    return { error: NextResponse.json({ error: "Authentication required." }, { status: 401 }) };
  }
  const user = await ensureSessionUserExists(claims);
  if (!user) {
    return { error: NextResponse.json({ error: "Session is invalid or expired." }, { status: 401 }) };
  }
  return { user };
}
