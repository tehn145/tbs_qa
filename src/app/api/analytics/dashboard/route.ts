import { NextResponse } from "next/server";
import { canGuestView, canReviewInputQa, getSessionFromCookies, isExecutive } from "@/lib/auth";
import { buildDashboardAnalytics } from "@/lib/server/analytics";
import { readStore } from "@/lib/server/store";

export async function GET(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const guestAllowed =
    canGuestView(session, "DASHBOARD") ||
    canGuestView(session, "SIX_SIGMA") ||
    canGuestView(session, "REPORTS");
  if (!isExecutive(session) && !canReviewInputQa(session) && !guestAllowed) {
    return NextResponse.json({ error: "Dashboard điều hành dành cho Admin, Ban Giám đốc và Quản lý Claims/QA." }, { status: 403 });
  }

  const url = new URL(req.url);
  const periodParam = url.searchParams.get("period");
  const filter = {
    fromDate: url.searchParams.get("fromDate") || undefined,
    toDate: url.searchParams.get("toDate") || undefined,
    period: (periodParam === "WEEK" || periodParam === "MONTH" || periodParam === "YEAR" ? periodParam : "CUSTOM") as "WEEK" | "MONTH" | "YEAR" | "CUSTOM",
    workshopId: url.searchParams.get("workshopId") || undefined,
    lineId: url.searchParams.get("lineId") || undefined,
    stageId: url.searchParams.get("stageId") || undefined,
    styleCode: url.searchParams.get("styleCode") || undefined,
  };

  const state = readStore();
  const data = buildDashboardAnalytics(state, filter);
  return NextResponse.json(data);
}
