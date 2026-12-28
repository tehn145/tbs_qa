import { NextResponse } from "next/server";
import { canGuestView, getSessionFromCookies, isGuestSession } from "@/lib/auth";
import { todayYmd } from "@/lib/format";
import { readStore } from "@/lib/server/store";

export async function GET(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session) && !canGuestView(session, "RFT_REALTIME")) {
    return NextResponse.json({ error: "Tài khoản Khách chưa được cấp quyền xem RFT Phân xưởng." }, { status: 403 });
  }

  const url = new URL(req.url);
  const date = url.searchParams.get("date") || todayYmd();
  const state = readStore();

  const records = state.qcInspections.filter((r) => !r.isDeleted && r.inspectionDate === date);

  const rows = state.workshops
    .filter((w) => w.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .flatMap((ws) => {
      const wsLines = state.lines.filter((l) => l.workshopId === ws.id && l.isActive);
      return wsLines.map((ln) => {
        const lineRecs = records.filter((r) => r.lineId === ln.id);
        const checkedQty = lineRecs.reduce((s, r) => s + r.checkedQty, 0);
        const passedQty = lineRecs.reduce((s, r) => s + r.passedQty, 0);
        const totalDefects = lineRecs.reduce((s, r) => s + r.totalDefects, 0);
        const majorCriticalCount = lineRecs.reduce((s, r) => s + r.criticalCount + r.majorCount, 0);
        const minorCount = lineRecs.reduce((s, r) => s + r.minorCount, 0);
        const rftPct = checkedQty > 0 ? Number(((passedQty / checkedQty) * 100).toFixed(1)) : 100;
        const lastUpdated =
          lineRecs.length > 0
            ? [...lineRecs].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0].updatedAt
            : null;
        return {
          date,
          workshopId: ws.id,
          workshopName: ws.name,
          workshopCode: ws.code,
          lineId: ln.id,
          lineName: ln.name,
          lineCode: ln.code,
          ticketCount: lineRecs.length,
          checkedQty,
          totalDefects,
          majorCriticalCount,
          minorCount,
          rftPct,
          rftTargetPct: ws.rftTargetPct,
          rftWarningPct: ws.rftWarningPct,
          lastUpdated,
        };
      });
    });

  const summaryChecked = rows.reduce((s, r) => s + r.checkedQty, 0);
  const summaryDefects = rows.reduce((s, r) => s + r.totalDefects, 0);
  const summaryPassed = records.reduce((s, r) => s + r.passedQty, 0);
  const overallRft = summaryChecked > 0 ? Number(((summaryPassed / summaryChecked) * 100).toFixed(1)) : 100;

  return NextResponse.json({
    date,
    syncedAt: new Date().toISOString(),
    summary: {
      checkedQty: summaryChecked,
      totalDefects: summaryDefects,
      ticketCount: records.length,
      overallRft,
    },
    rows,
    alerts: state.smartAlerts.filter((a) => !a.isResolved).slice(0, 6),
  });
}
