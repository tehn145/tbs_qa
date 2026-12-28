import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getSessionFromCookies, isExecutive, toActorSnapshot } from "@/lib/auth";
import { computeUserKpiStats } from "@/lib/server/kpi";
import { appendAuditLog, persistStore, readStore } from "@/lib/server/store";
import { ROLE_LABELS } from "@/types/qms";

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFCBD5E1" } },
  bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
  left: { style: "thin", color: { argb: "FFCBD5E1" } },
  right: { style: "thin", color: { argb: "FFCBD5E1" } },
};

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!isExecutive(session)) {
    return NextResponse.json({ error: "Chỉ Admin và PGĐ QLCL được xuất bảng KPI toàn bộ nhân sự." }, { status: 403 });
  }

  const state = readStore();
  const wb = new ExcelJS.Workbook();
  wb.creator = "TBS Group QMS — Trung tâm Giày Mẫu";
  wb.created = new Date();

  const ws = wb.addWorksheet("KPI 15 Nhân sự QLCL", {
    pageSetup: { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  ws.mergeCells("A1:I1");
  const t = ws.getCell("A1");
  t.value = "TBS GROUP — TRUNG TÂM GIÀY MẪU | BẢNG KPI TỔNG HỢP 15 NHÂN SỰ QLCL";
  t.font = { name: "Arial", bold: true, size: 13, color: { argb: "FFFFFFFF" } };
  t.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF008744" } };
  t.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(1).height = 30;

  ws.mergeCells("A2:I2");
  const s = ws.getCell("A2");
  s.value = `5A Đường Đỗ Mười, P. Dĩ An, TP.HCM | Xuất bởi: ${session.fullName} | Ngày: ${new Date().toLocaleDateString("vi-VN")}`;
  s.font = { name: "Arial", italic: true, size: 9.5, color: { argb: "FF065F46" } };
  s.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFECFDF5" } };
  s.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(2).height = 20;

  const h = ws.addRow(["MSNV", "Họ và tên", "Vai trò", "Phạm vi công việc", "Hôm nay", "KPI Tổng hợp (Tự động)", "QA/CFA/LAB/Claims", "RFT TB", "Sửa bất thường"]);
  h.height = 26;
  h.eachCell((c) => {
    c.font = { name: "Arial", bold: true, size: 9.5, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEA580C" } };
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    c.border = THIN_BORDER;
  });

  state.users.forEach((u, i) => {
    const k = computeUserKpiStats(state, u);
    const r = ws.addRow([
      u.employeeCode || (u.isGuest ? "GUEST" : ""),
      u.fullName,
      ROLE_LABELS[u.role],
      u.title || "",
      k.todayCount,
      k.kpiSummary,
      `${k.qcTickets} / ${k.cfaTickets} / ${k.labReports} / ${k.claimsCount}`,
      k.avgRftPct !== null ? `${k.avgRftPct}%` : "—",
      k.suspiciousEdits,
    ]);
    r.height = 21;
    const zebra = i % 2 === 1 ? "FFF8FAFC" : "FFFFFFFF";
    r.eachCell((c) => {
      c.font = { name: "Arial", size: 9.5 };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: zebra } };
      c.alignment = { vertical: "middle", wrapText: true };
      c.border = THIN_BORDER;
    });
  });

  ws.views = [{ state: "frozen", ySplit: 3 }];
  ws.columns = [{ width: 13 }, { width: 22 }, { width: 22 }, { width: 34 }, { width: 10 }, { width: 34 }, { width: 18 }, { width: 10 }, { width: 14 }];

  const actor = toActorSnapshot(session);
  appendAuditLog(state, {
    entityType: "EXPORT",
    entityId: "kpi_15_staff",
    action: "EXPORT",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    reason: "Xuất bảng KPI tổng hợp 15 nhân sự QLCL (.xlsx)",
  });
  persistStore(state);

  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buf), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="TBS_KPI_15_NhanSu_QLCL_${new Date().toISOString().slice(0, 10)}.xlsx"`,
    },
  });
}
