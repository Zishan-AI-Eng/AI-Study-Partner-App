import { NextResponse } from "next/server";
import { getSessionUserId } from "./auth";
import { findUserById } from "./db";
import { User } from "@/lib/types";

export async function requireAuthUser(): Promise<
  { user: User; error?: never } | { user?: never; error: NextResponse }
> {
  const userId = await getSessionUserId();
  if (!userId) {
    return { error: NextResponse.json({ error: "Authentication required." }, { status: 401 }) };
  }
  const user = await findUserById(userId);
  if (!user) {
    return { error: NextResponse.json({ error: "Session is invalid or expired." }, { status: 401 }) };
  }
  return { user };
}
