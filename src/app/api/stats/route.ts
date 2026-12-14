import { NextResponse } from "next/server";
import { getUserStats } from "@/lib/server/db";
import { requireAuthUser } from "@/lib/server/http";

export async function GET() {
  const auth = await requireAuthUser();
  if (auth.error) return auth.error;

  const stats = await getUserStats(auth.user.id);
  return NextResponse.json({ stats });
}
