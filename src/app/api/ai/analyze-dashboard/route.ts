import { NextResponse } from "next/server";
import { getSessionFromCookies, isGuestSession } from "@/lib/auth";
import { generate4m1eAnalysis } from "@/lib/server/ai-service";
import { buildDashboardAnalytics } from "@/lib/server/analytics";
import { readStore } from "@/lib/server/store";
import type { DashboardFilter } from "@/types/qms";

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session) || (session.role !== "ADMIN" && session.role !== "DIRECTOR")) {
    return NextResponse.json({ error: "Tính năng AI Phân tích dành cho Admin và Ban Giám đốc." }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as DashboardFilter;
  const state = readStore();
  const analytics = buildDashboardAnalytics(state, body);

  const wsName = body.workshopId ? state.workshops.find((w) => w.id === body.workshopId)?.name : "Toàn Trung tâm";
  const label = `${body.fromDate || "Tất cả"} → ${body.toDate || "Hiện tại"} | ${wsName}${body.styleCode ? ` | Style ${body.styleCode}` : ""}`;

  const analysis = await generate4m1eAnalysis(analytics, label);
  return NextResponse.json({ analysis });
}
