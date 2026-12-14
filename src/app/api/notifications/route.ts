import { NextResponse } from "next/server";
import { getUserNotifications, markAllNotificationsRead } from "@/lib/server/db";
import { requireAuthUser } from "@/lib/server/http";

export async function GET() {
  const auth = await requireAuthUser();
  if (auth.error) return auth.error;

  const notifications = await getUserNotifications(auth.user.id);
  return NextResponse.json({ notifications });
}

export async function POST() {
  const auth = await requireAuthUser();
  if (auth.error) return auth.error;

  await markAllNotificationsRead(auth.user.id);
  return NextResponse.json({ ok: true });
}
