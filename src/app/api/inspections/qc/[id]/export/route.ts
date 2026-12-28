import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { canGuestView, getSessionFromCookies, isGuestSession, toActorSnapshot } from "@/lib/auth";
import { appendAuditLog, persistStore, readStore } from "@/lib/server/store";
import { formatDateTimeVi, formatDateVi } from "@/lib/format";
import { UNIT_LABELS } from "@/types/qms";

const INPUT_TEAM_IDS = new Set(["u-diep", "u-hien", "u-oai", "u-thoa"]);

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFCBD5E1" } },
  bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
  left: { style: "thin", color: { argb: "FFCBD5E1" } },
  right: { style: "thin", color: { argb: "FFCBD5E1" } },
};

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!isGuestSession(session) && (session.role === "LAB_MANAGER" || session.role === "QA_LAB")) {
    return NextResponse.json({ error: "Nhân sự LAB không thuộc phạm vi tải phiếu kiểm QA." }, { status: 403 });
  }

  const { id } = await context.params;
  const state = readStore();
  const rec = state.qcInspections.find((r) => r.id === id && !r.isDeleted);
  if (!rec) return NextResponse.json({ error: "Không tìm thấy phiếu kiểm." }, { status: 404 });

  if (isGuestSession(session)) {
    if (canGuestView(session, "RECORDS_ALL")) {
      // Allowed
    } else if (canGuestView(session, "RECORDS_OAI") && rec.createdBy === "u-oai") {
      // Allowed
    } else {
      return NextResponse.json({ error: "Tài khoản Khách không được cấp quyền tải phiếu kiểm này." }, { status: 403 });
    }
  } else if (session.role === "QA" && rec.createdBy !== session.userId) {
    return NextResponse.json({ error: "Bạn chỉ được tải phiếu do chính mình lập." }, { status: 403 });
  } else if (session.role === "CLAIMS_MANAGER" && !INPUT_TEAM_IDS.has(rec.createdBy)) {
    return NextResponse.json({ error: "Chỉ được tải phiếu của Oai, Điệp, Hiền và Thoa." }, { status: 403 });
  }

  const wsName = state.workshops.find((w) => w.id === rec.workshopId)?.name || rec.workshopId;
  const lnName = state.lines.find((l) => l.id === rec.lineId)?.name || rec.lineId;
  const ageHours = (Date.now() - new Date(rec.createdAt).getTime()) / 3600000;
  const locked = ageHours > 24;

  const wb = new ExcelJS.Workbook();
  wb.creator = "TBS Group QMS — Trung tâm Giày Mẫu";
  wb.created = new Date();

  const ws = wb.addWorksheet("Phiếu kiểm QA", {
    pageSetup: { orientation: "portrait", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  // Banner
  ws.mergeCells("A1:D1");
  const title = ws.getCell("A1");
  title.value = `TBS GROUP — TRUNG TÂM GIÀY MẪU | PHIẾU KIỂM QA: ${rec.docNo}`;
  title.font = { name: "Arial", bold: true, size: 13, color: { argb: "FFFFFFFF" } };
  title.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF008744" } };
  title.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(1).height = 32;

  ws.mergeCells("A2:D2");
  const sub = ws.getCell("A2");
  sub.value = `Địa chỉ: 5A Đường Đỗ Mười, P. Dĩ An, TP.HCM | Xuất bởi: ${session.fullName} (${formatDateTimeVi(new Date().toISOString())})`;
  sub.font = { name: "Arial", italic: true, size: 9.5, color: { argb: "FF065F46" } };
  sub.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFECFDF5" } };
  sub.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(2).height = 20;

  ws.addRow([]);

  // Section 1: Ticket Info
  const s1 = ws.addRow(["I. THÔNG TIN PHIẾU KIỂM", "", "", ""]);
  ws.mergeCells(`A${s1.number}:D${s1.number}`);
  s1.getCell(1).font = { name: "Arial", bold: true, size: 10.5, color: { argb: "FFFFFFFF" } };
  s1.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF065F46" } };
  s1.height = 22;

  const infoPairs: Array<[string, string, string, string]> = [
    ["Số phiếu", rec.docNo, "Ngày kiểm", formatDateVi(rec.inspectionDate)],
    ["Khu", rec.zoneName || wsName, "Khung giờ", rec.workHourSlot],
    ["Công đoạn", rec.processStageText || rec.subTask || lnName, "Đơn vị tính", UNIT_LABELS[rec.unit || "DOI"]],
    ["Mã Stock (Mã giày)", rec.styleCode, "Pattern Name", rec.patternName || rec.styleCode],
    ["Người lập phiếu", rec.createdBySnap.fullName, "Thời gian tạo", formatDateTimeVi(rec.createdAt)],
    ["Khóa chỉnh sửa (24h)", locked ? "Đã khóa (> 24 giờ)" : `Còn hiệu lực (${Math.max(0, 24 - ageHours).toFixed(1)}h)`, "Số ảnh minh chứng", `${rec.photos.length} ảnh`],
  ];
  if (rec.materialType) {
    infoPairs.push([
      "Loại vật tư",
      rec.materialType,
      "So màu / Cấp độ",
      `${rec.colorMatchOk === false ? "Lệch màu" : "OK"} · ${rec.materialGrade || "—"}`,
    ]);
    infoPairs.push([
      "% Da xài được",
      rec.usablePct != null ? `${rec.usablePct}%` : "—",
      "Số SO / P/O",
      rec.soNumber,
    ]);
  }

  for (const [k1, v1, k2, v2] of infoPairs) {
    const r = ws.addRow([k1, v1, k2, v2]);
    r.height = 20;
    [1, 3].forEach((c) => {
      const cell = r.getCell(c);
      cell.font = { name: "Arial", bold: true, size: 9.5, color: { argb: "FF334155" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      cell.border = THIN_BORDER;
    });
    [2, 4].forEach((c) => {
      const cell = r.getCell(c);
      cell.font = { name: "Arial", size: 9.5, color: { argb: "FF0F172A" } };
      cell.border = THIN_BORDER;
    });
  }

  ws.addRow([]);

  // Section 2: KPI Summary
  const s2 = ws.addRow(["II. KẾT QUẢ KIỂM TRA", "", "", ""]);
  ws.mergeCells(`A${s2.number}:D${s2.number}`);
  s2.getCell(1).font = { name: "Arial", bold: true, size: 10.5, color: { argb: "FFFFFFFF" } };
  s2.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEA580C" } };
  s2.height = 22;

  const kHead = ws.addRow(["Tổng kiểm", "Số lượng ĐẠT (OK)", "Số lượng LỖI / Điểm lỗi", "% RFT"]);
  kHead.eachCell((c) => {
    c.font = { name: "Arial", bold: true, size: 9.5, color: { argb: "FF0F172A" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
    c.alignment = { horizontal: "center", vertical: "middle" };
    c.border = THIN_BORDER;
  });
  const kVal = ws.addRow([
    rec.checkedQty,
    rec.passedQty,
    `${rec.defectiveQty} / ${rec.totalDefects}`,
    `${rec.rftPct}%`,
  ]);
  kVal.height = 26;
  kVal.eachCell((c, idx) => {
    c.font = { name: "Arial", bold: true, size: 12, color: { argb: idx === 3 ? "FFB91C1C" : idx === 4 ? "FF047857" : "FF0F172A" } };
    c.alignment = { horizontal: "center", vertical: "middle" };
    c.border = THIN_BORDER;
  });

  ws.addRow([]);

  // Section 3: Defect details
  const s3 = ws.addRow(["III. CHI TIẾT MÃ LỖI GHI NHẬN", "", "", ""]);
  ws.mergeCells(`A${s3.number}:D${s3.number}`);
  s3.getCell(1).font = { name: "Arial", bold: true, size: 10.5, color: { argb: "FFFFFFFF" } };
  s3.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF065F46" } };
  s3.height = 22;

  const dHead = ws.addRow(["Mã lỗi", "Tên lỗi", "Mức độ", "Số lượng"]);
  dHead.eachCell((c) => {
    c.font = { name: "Arial", bold: true, size: 9.5, color: { argb: "FF0F172A" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFECFDF5" } };
    c.alignment = { horizontal: "center" };
    c.border = THIN_BORDER;
  });
  if (rec.defects.length === 0) {
    const empty = ws.addRow(["—", "Không ghi nhận lỗi nào (Đạt 100%)", "—", 0]);
    empty.eachCell((c) => {
      c.font = { name: "Arial", italic: true, size: 9.5, color: { argb: "FF047857" } };
      c.border = THIN_BORDER;
    });
  } else {
    for (const d of rec.defects) {
      const r = ws.addRow([d.code, d.name, d.severity, d.qty]);
      r.eachCell((c) => {
        c.font = { name: "Arial", size: 9.5 };
        c.border = THIN_BORDER;
      });
    }
  }

  if (rec.notes) {
    ws.addRow([]);
    const nr = ws.addRow(["Ghi chú", rec.notes, "", ""]);
    ws.mergeCells(`B${nr.number}:D${nr.number}`);
    nr.getCell(1).font = { bold: true, size: 9.5 };
    nr.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
    nr.eachCell((c) => (c.border = THIN_BORDER));
  }

  // Section 4: Reminders & Edit History (Audit Trail)
  ws.addRow([]);
  const s4 = ws.addRow(["IV. NHẮC NHỞ & LỊCH SỬ CHỈNH SỬA (AUDIT TRAIL)", "", "", ""]);
  ws.mergeCells(`A${s4.number}:D${s4.number}`);
  s4.getCell(1).font = { name: "Arial", bold: true, size: 10.5, color: { argb: "FFFFFFFF" } };
  s4.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF334155" } };
  s4.height = 22;

  const hHead = ws.addRow(["Loại", "Người thực hiện", "Thời gian", "Nội dung / Lý do"]);
  hHead.eachCell((c) => {
    c.font = { name: "Arial", bold: true, size: 9.5 };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
    c.border = THIN_BORDER;
  });
  const combined: Array<[string, string, string, string]> = [
    ...(rec.reminders || []).map((rm): [string, string, string, string] => [
      "Nhắc nhở",
      rm.byName,
      formatDateTimeVi(rm.at),
      rm.message,
    ]),
    ...rec.editHistory.map((eh): [string, string, string, string] => [
      "Chỉnh sửa",
      `${eh.by.fullName} (${eh.by.role})`,
      formatDateTimeVi(eh.at),
      eh.reason,
    ]),
  ];
  if (combined.length === 0) {
    const empty = ws.addRow(["—", "Chưa có nhắc nhở / chỉnh sửa", "—", "—"]);
    empty.eachCell((c) => {
      c.font = { italic: true, size: 9.5, color: { argb: "FF64748B" } };
      c.border = THIN_BORDER;
    });
  } else {
    for (const row of combined) {
      const r = ws.addRow(row);
      r.eachCell((c) => {
        c.font = { size: 9.5 };
        c.border = THIN_BORDER;
        c.alignment = { wrapText: true };
      });
    }
  }

  ws.columns = [{ width: 22 }, { width: 32 }, { width: 22 }, { width: 30 }];

  const actor = toActorSnapshot(session);
  appendAuditLog(state, {
    entityType: "EXPORT",
    entityId: rec.id,
    action: "EXPORT",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    reason: `Tải xuống phiếu kiểm ${rec.docNo} (.xlsx)`,
  });
  persistStore(state);

  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buf), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="PhieuKiem_${rec.docNo}.xlsx"`,
    },
  });
}
