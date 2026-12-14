import { NextResponse } from "next/server";
import { getUserResults } from "@/lib/server/db";
import { requireAuthUser } from "@/lib/server/http";

export async function GET() {
  const auth = await requireAuthUser();
  if (auth.error) return auth.error;

  const results = await getUserResults(auth.user.id);
  return NextResponse.json({ results });
}
