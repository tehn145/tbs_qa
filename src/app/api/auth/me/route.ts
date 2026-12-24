import { NextResponse } from "next/server";
import { getSessionFromCookies, toSafeUser } from "@/lib/auth";
import { getDataBackendMode, readStore } from "@/lib/server/store";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  const state = readStore();
  const user = state.users.find((u) => u.id === session.userId);
  if (!user || !user.isActive) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({
    user: toSafeUser(user),
    backendMode: getDataBackendMode(),
    aiConfigured: Boolean(process.env.GROQ_API_KEY || process.env.GEMINI_API_KEY),
  });
}
