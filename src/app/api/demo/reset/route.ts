import { NextResponse } from "next/server";
import { seedDemoDataForUser } from "@/lib/server/db";
import { requireAuthUser } from "@/lib/server/http";

export async function POST() {
  const auth = await requireAuthUser();
  if (auth.error) return auth.error;

  await seedDemoDataForUser(auth.user.id);
  return NextResponse.json({ ok: true });
}
