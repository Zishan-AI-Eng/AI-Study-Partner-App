import { NextResponse } from "next/server";
import { clearSessionCookie, hashPassword, verifyPassword } from "@/lib/server/auth";
import { deleteUser, findStoredUserById, updateUser } from "@/lib/server/db";
import { requireAuthUser } from "@/lib/server/http";

export async function PATCH(request: Request) {
  const auth = await requireAuthUser();
  if (auth.error) return auth.error;

  const body = (await request.json().catch(() => null)) as {
    name?: string;
    notificationsEnabled?: boolean;
    currentPassword?: string;
    newPassword?: string;
  } | null;

  if (!body) {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const updates: {
    name?: string;
    notificationsEnabled?: boolean;
    passwordHash?: string;
    passwordSalt?: string;
  } = {};

  if (typeof body.name === "string") {
    const trimmed = body.name.trim();
    if (trimmed.length < 2) {
      return NextResponse.json({ error: "Name must be at least 2 characters." }, { status: 400 });
    }
    updates.name = trimmed;
  }

  if (typeof body.notificationsEnabled === "boolean") {
    updates.notificationsEnabled = body.notificationsEnabled;
  }

  if (typeof body.newPassword === "string" && body.newPassword.length > 0) {
    if (body.newPassword.length < 6) {
      return NextResponse.json(
        { error: "New password must be at least 6 characters." },
        { status: 400 },
      );
    }
    const stored = await findStoredUserById(auth.user.id);
    if (
      !stored ||
      !body.currentPassword ||
      !verifyPassword(body.currentPassword, stored.passwordHash, stored.passwordSalt)
    ) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400 },
      );
    }
    const { hash, salt } = hashPassword(body.newPassword);
    updates.passwordHash = hash;
    updates.passwordSalt = salt;
  }

  const updated = await updateUser(auth.user.id, updates);
  if (!updated) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  return NextResponse.json({ user: updated });
}

export async function DELETE() {
  const auth = await requireAuthUser();
  if (auth.error) return auth.error;

  await deleteUser(auth.user.id);
  await clearSessionCookie();
  return NextResponse.json({ deleted: true });
}
