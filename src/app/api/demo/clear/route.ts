import { NextResponse } from "next/server";
import { clearUserData } from "@/lib/server/db";
import { requireAuthUser } from "@/lib/server/http";

export async function POST() {
  const auth = await requireAuthUser();
  if (auth.error) return auth.error;

  await clearUserData(auth.user.id);
  return NextResponse.json({ ok: true });
}
