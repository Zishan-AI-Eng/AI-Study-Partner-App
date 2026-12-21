import { NextResponse } from "next/server";
import { DEMO_EMAIL, setSessionCookie, verifyPassword } from "@/lib/server/auth";
import { ensureDemoUser, findUserByEmail } from "@/lib/server/db";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      email?: string;
      password?: string;
      rememberMe?: boolean;
    } | null;

    const email = body?.email?.trim().toLowerCase() ?? "";
    const password = body?.password ?? "";
    const rememberMe = Boolean(body?.rememberMe);

    if (!email || !password) {
      return NextResponse.json(
        { error: "Please enter your email and password." },
        { status: 400 },
      );
    }

    if (email === DEMO_EMAIL) {
      await ensureDemoUser();
    }

    const stored = await findUserByEmail(email);
    if (!stored || !verifyPassword(password, stored.passwordHash, stored.passwordSalt)) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    await setSessionCookie(stored.id, rememberMe, {
      email: stored.email,
      name: stored.name,
    });
    return NextResponse.json({
      user: {
        id: stored.id,
        name: stored.name,
        email: stored.email,
        notificationsEnabled: stored.notificationsEnabled,
        createdAt: stored.createdAt,
      },
    });
  } catch {
    return NextResponse.json({ error: "Unable to sign in right now." }, { status: 500 });
  }
}
