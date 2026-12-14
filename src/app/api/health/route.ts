import { NextResponse } from "next/server";

export async function GET() {
  const aiProvider = process.env.GEMINI_API_KEY?.trim()
    ? "gemini"
    : process.env.OPENAI_API_KEY?.trim()
      ? "openai"
      : "local";

  return NextResponse.json({
    ok: true,
    service: "studyai",
    aiProvider,
    timestamp: new Date().toISOString(),
  });
}
