import { NextResponse } from "next/server";
import { canGuestView, canReviewInputQa, getSessionFromCookies, isExecutive, isGuestSession } from "@/lib/auth";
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
    week: url.searchParams.get("week") || undefined,
  };

  const state = readStore();
  const data = buildDashboardAnalytics(state, filter);
  if (isGuestSession(session)) {
    if (!canGuestView(session, "LAB_FLOW")) {
      data.labSummary = [];
      data.weeklyRecurring.labRecurring = [];
      data.weeklyRecurring.summary.labRepeatCodeCount = 0;
    }
    if (!canGuestView(session, "CAP")) {
      data.capSummary = { total: 0, open: 0, inProgress: 0, closed: 0 };
    }
    if (!canGuestView(session, "RECYCLING")) {
      data.recycleSummary = {
        totalRework: 0,
        totalReworkInspected: 0,
        blockRatePct: 0,
        subjectiveQty: 0,
        objectiveQty: 0,
        targetPct: data.recycleSummary.targetPct,
        recordsCount: 0,
      };
    }
    if (!canGuestView(session, "CFA_ANALYTICS") && !canGuestView(session, "RECORDS_CFA")) {
      data.kpis.cfaPassCount = 0;
      data.kpis.cfaFailCount = 0;
    }
  }
  return NextResponse.json(data);
}
