import { redirect } from "next/navigation";
import { getSessionFromCookies, toSafeUser } from "@/lib/auth";
import { getDataBackendMode, readStore } from "@/lib/server/store";
import { AppShell } from "@/components/AppShell";

export default async function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const session = await getSessionFromCookies();
  if (!session) redirect("/");

  const state = readStore();
  const user = state.users.find((u) => u.id === session.userId);
  if (!user || !user.isActive) redirect("/");

  return (
    <AppShell
      user={toSafeUser(user)}
      aiConfigured={Boolean(process.env.GROQ_API_KEY || process.env.GEMINI_API_KEY)}
      backendMode={getDataBackendMode()}
    >
      {children}
    </AppShell>
  );
}
