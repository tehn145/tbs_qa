import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getSessionFromCookies, toActorSnapshot } from "@/lib/auth";
import { buildDashboardAnalytics } from "@/lib/server/analytics";
import { appendAuditLog, persistStore, readStore } from "@/lib/server/store";

export async function GET(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const url = new URL(req.url);
  const filter = {
    fromDate: url.searchParams.get("fromDate") || undefined,
    toDate: url.searchParams.get("toDate") || undefined,
    workshopId: url.searchParams.get("workshopId") || undefined,
    lineId: url.searchParams.get("lineId") || undefined,
    stageId: url.searchParams.get("stageId") || undefined,
    styleCode: url.searchParams.get("styleCode") || undefined,
  };

  const state = readStore();
  const analytics = buildDashboardAnalytics(state, filter);

  const wb = new ExcelJS.Workbook();
  wb.creator = "TBS Group QMS";
  wb.created = new Date();

  // Sheet 1: Executive Summary
  const wsSum = wb.addWorksheet("Tổng quan QMS");
  wsSum.mergeCells("A1:F1");
  const titleCell = wsSum.getCell("A1");
  titleCell.value = "TBS GROUP — TRUNG TÂM GIÀY MẪU | BÁO CÁO CHẤT LƯỢNG (QMS)";
  titleCell.font = { bold: true, size: 14, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F1E36" } };
  titleCell.alignment = { horizontal: "center", vertical: "middle" };
  wsSum.getRow(1).height = 30;

  wsSum.mergeCells("A2:F2");
  wsSum.getCell("A2").value = `Địa chỉ: 5A Đường Đỗ Mười, Phường Dĩ An, Thành phố Hồ Chí Minh | Kỳ báo cáo: ${filter.fromDate || "Tất cả"} → ${filter.toDate || "Hiện tại"} | Người xuất: ${session.fullName}`;
  wsSum.getCell("A2").font = { italic: true, size: 10, color: { argb: "FF475569" } };

  wsSum.addRow([]);
  const kpiHeader = wsSum.addRow(["Chỉ số KPI", "Giá trị", "So sánh kỳ trước (MoM)", "Ghi chú"]);
  kpiHeader.font = { bold: true, color: { argb: "FFFFFFFF" } };
  kpiHeader.eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
  });

  wsSum.addRow(["Tỉ lệ lỗi (Defect Rate %)", `${analytics.kpis.defectRatePct}%`, `${analytics.kpis.mom.defectRateDiffPts > 0 ? "+" : ""}${analytics.kpis.mom.defectRateDiffPts} pts`, ""]);
  wsSum.addRow(["Tỉ lệ đạt ngay lần đầu (RFT %)", `${analytics.kpis.rftPct}%`, `${analytics.kpis.mom.rftDiffPts > 0 ? "+" : ""}${analytics.kpis.mom.rftDiffPts} pts`, ""]);
  wsSum.addRow(["Tổng số lỗi phát hiện", analytics.kpis.totalDefects, `${analytics.kpis.mom.totalDefectsPctChange}%`, ""]);
  wsSum.addRow(["Tổng số lượng kiểm (Đôi)", analytics.kpis.checkedQty, `${analytics.kpis.mom.checkedQtyPctChange}%`, ""]);
  wsSum.addRow(["Tổng số phiếu kiểm", analytics.kpis.ticketCount, `${analytics.kpis.mom.ticketCountPctChange}%`, ""]);
  wsSum.addRow(["Kết quả CFA", `${analytics.kpis.cfaPassCount} PASS / ${analytics.kpis.cfaFailCount} FAIL`, "", ""]);

  wsSum.addRow([]);
  const wsBreakHeader = wsSum.addRow(["Phân xưởng", "Mã khu", "Số phiếu", "Tổng kiểm", "Tổng lỗi", "% RFT"]);
  wsBreakHeader.font = { bold: true };
  wsBreakHeader.eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
  });
  for (const w of analytics.workshopBreakdown) {
    wsSum.addRow([w.name, w.code, w.ticketCount, w.checkedQty, w.totalDefects, `${w.rftPct}%`]);
  }
  wsSum.columns = [{ width: 32 }, { width: 16 }, { width: 22 }, { width: 18 }, { width: 16 }, { width: 14 }];

  // Sheet 2: Pareto Defects
  const wsPar = wb.addWorksheet("Pareto Mã lỗi");
  const pHead = wsPar.addRow(["Mã lỗi", "Tên lỗi", "Mức độ", "Số lượng", "Tỉ trọng %", "Tích lũy %"]);
  pHead.font = { bold: true, color: { argb: "FFFFFFFF" } };
  pHead.eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F1E36" } };
  });
  for (const p of analytics.pareto) {
    wsPar.addRow([p.code, p.name, p.severity, p.qty, `${p.pct}%`, `${p.cumulativePct}%`]);
  }
  wsPar.columns = [{ width: 12 }, { width: 42 }, { width: 14 }, { width: 12 }, { width: 12 }, { width: 12 }];

  // Sheet 3: QC Records
  const wsRec = wb.addWorksheet("Chi tiết Phiếu QC");
  const rHead = wsRec.addRow(["Số phiếu", "Ngày", "Khu vực", "Tổ", "Công đoạn", "SO", "Mã giày", "Vòng mẫu", "Tổng kiểm", "Đạt", "Lỗi", "% RFT", "Người kiểm"]);
  rHead.font = { bold: true, color: { argb: "FFFFFFFF" } };
  rHead.eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F1E36" } };
  });
  for (const r of state.qcInspections.filter((q) => !q.isDeleted).slice(0, 300)) {
    const wsName = state.workshops.find((w) => w.id === r.workshopId)?.name || r.workshopId;
    const lnName = state.lines.find((l) => l.id === r.lineId)?.name || r.lineId;
    const sgName = state.stages.find((s) => s.id === r.stageId)?.name || r.stageId;
    wsRec.addRow([r.docNo, r.inspectionDate, wsName, lnName, sgName, r.soNumber, r.styleCode, r.sampleRound, r.checkedQty, r.passedQty, r.totalDefects, `${r.rftPct}%`, r.createdBySnap.fullName]);
  }
  wsRec.columns = Array(13).fill({ width: 16 });

  const actor = toActorSnapshot(session);
  appendAuditLog(state, {
    entityType: "EXPORT",
    entityId: "dashboard_excel",
    action: "EXPORT",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    reason: `Xuất báo cáo Excel (${filter.fromDate || "Tất cả"} → ${filter.toDate || "Hiện tại"})`,
  });
  persistStore(state);

  const buffer = await wb.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="TBS_QMS_BaoCao_${new Date().toISOString().slice(0, 10)}.xlsx"`,
    },
  });
}
