import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { canGuestView, getSessionFromCookies, isGuestSession, toActorSnapshot } from "@/lib/auth";
import { analyzeVendorQualityWorkbook } from "@/lib/server/vendor-analysis";
import { appendAuditLog, persistStore, readStore, waitForCloudFlush } from "@/lib/server/store";
import type { VendorQualityReport } from "@/types/qms";

export const dynamic = "force-dynamic";

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFCBD5E1" } },
  bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
  left: { style: "thin", color: { argb: "FFCBD5E1" } },
  right: { style: "thin", color: { argb: "FFCBD5E1" } },
};

function canReadVendorQuality(session: NonNullable<Awaited<ReturnType<typeof getSessionFromCookies>>>): boolean {
  if (isGuestSession(session)) {
    return (
      canGuestView(session, "VENDOR_QUALITY") ||
      canGuestView(session, "DASHBOARD") ||
      canGuestView(session, "LAB_FLOW")
    );
  }
  return true;
}

export async function GET(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!canReadVendorQuality(session)) {
    return NextResponse.json({ error: "Tài khoản Khách chưa được cấp quyền xem Đánh giá Nhà cung ứng." }, { status: 403 });
  }

  const state = readStore();
  const report = state.vendorQuality || null;
  const url = new URL(req.url);

  if (url.searchParams.get("export") === "1") {
    if (!report) {
      return NextResponse.json({ error: "Chưa có dữ liệu Đánh giá Nhà cung ứng để xuất báo cáo." }, { status: 404 });
    }
    const wb = new ExcelJS.Workbook();
    wb.creator = "TBS Group QMS — Đánh giá NCU";
    wb.created = new Date();

    // Sheet 1: Ranking
    const ws1 = wb.addWorksheet("Xếp hạng NCU", {
      pageSetup: { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    });
    const cols1 = [
      "Hạng",
      "Điểm (100)",
      "Tên NCU",
      "Phân loại",
      "Loại vật tư",
      "Tổng mẫu SX+PLM",
      "SX",
      "PLM",
      "PASS Lần 1",
      "OVERRIDE",
      "FAIL Lần 1",
      "REJECT Lần 1",
      "FAIL Cuối",
      "Retest",
      "FPY% Lần 1",
      "Tỉ lệ FAIL cuối%",
      "Lead Time TB (ngày)",
      "Dev Fail",
      "Dev đang xử lý",
      "Top mã lỗi",
    ];
    ws1.mergeCells(1, 1, 1, cols1.length);
    const t1 = ws1.getCell(1, 1);
    t1.value = `TBS GROUP — BÁO CÁO ĐÁNH GIÁ CHẤT LƯỢNG NHÀ CUNG ỨNG (NĂM ${report.year})`;
    t1.font = { name: "Arial", bold: true, size: 13, color: { argb: "FFFFFFFF" } };
    t1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF008744" } };
    t1.alignment = { horizontal: "center", vertical: "middle" };
    ws1.getRow(1).height = 30;

    ws1.mergeCells(2, 1, 2, cols1.length);
    const sub1 = ws1.getCell(2, 1);
    sub1.value = `Nguồn: ${report.sourceFileName} | Tổng: ${report.summary.totalRows} dòng | FPY TB: ${report.summary.overallFpyPct}% | Hạng A:${report.summary.gradeCounts.A} · B:${report.summary.gradeCounts.B} · C:${report.summary.gradeCounts.C} · D:${report.summary.gradeCounts.D}`;
    sub1.font = { name: "Arial", italic: true, size: 9.5, color: { argb: "FF065F46" } };
    sub1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFECFDF5" } };
    ws1.getRow(2).height = 20;

    const hr = ws1.addRow(cols1);
    hr.height = 26;
    hr.eachCell((c) => {
      c.font = { name: "Arial", bold: true, size: 9, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEA580C" } };
      c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      c.border = THIN_BORDER;
    });

    const sorted = [...report.vendors].sort((a, b) => {
      if (a.isInternal !== b.isInternal) return a.isInternal ? 1 : -1;
      return a.score - b.score;
    });
    sorted.forEach((v, i) => {
      const r = ws1.addRow([
        v.grade,
        v.score,
        v.name,
        v.isInternal ? "Nội bộ" : "NCU ngoài",
        v.materialTypes.join(", "),
        v.total,
        v.prodTotal,
        v.plmTotal,
        v.pass1,
        v.override1,
        v.fail1,
        v.reject1,
        v.finalFail,
        v.retest,
        v.fpyPct,
        v.finalFailRatePct,
        v.avgLeadDays ?? "—",
        v.devFails,
        v.openDevFails,
        v.topCodes.map((x) => `${x.code} (${x.count})`).join(", "),
      ]);
      const zebra = i % 2 === 1 ? "FFF8FAFC" : "FFFFFFFF";
      r.eachCell((c, col) => {
        c.font = { name: "Arial", size: 9 };
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: zebra } };
        c.border = THIN_BORDER;
        c.alignment = { vertical: "middle", wrapText: col === 20 };
        if (col === 1) {
          c.alignment = { horizontal: "center", vertical: "middle" };
          if (v.grade === "A") {
            c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCFCE7" } };
            c.font = { name: "Arial", bold: true, color: { argb: "FF166534" } };
          } else if (v.grade === "B") {
            c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDBEAFE" } };
            c.font = { name: "Arial", bold: true, color: { argb: "FF1E40AF" } };
          } else if (v.grade === "C") {
            c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } };
            c.font = { name: "Arial", bold: true, color: { argb: "FF92400E" } };
          } else {
            c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } };
            c.font = { name: "Arial", bold: true, color: { argb: "FF991B1B" } };
          }
        }
      });
    });
    ws1.views = [{ state: "frozen", ySplit: 3 }];
    ws1.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: cols1.length } };
    ws1.columns = cols1.map((h, i) => ({ width: i === 2 ? 24 : i === 19 ? 34 : Math.max(10, Math.min(18, h.length + 3)) }));

    // Sheet 2: Monthly Trend
    const ws2 = wb.addWorksheet("Xu hướng Tháng");
    ws2.addRow(["Tháng", "Dev Fail", "SX PASS", "SX OVERRIDE", "SX FAIL", "SX REJECT", "PLM PASS", "PLM OVERRIDE", "PLM FAIL", "PLM REJECT"]).eachCell((c) => {
      c.font = { name: "Arial", bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF065F46" } };
      c.border = THIN_BORDER;
    });
    for (const m of report.monthlyTrend) {
      ws2.addRow([m.label, m.devFail, m.prodPass, m.prodOverride, m.prodFail, m.prodReject, m.plmPass, m.plmOverride, m.plmFail, m.plmReject]).eachCell((c) => {
        c.border = THIN_BORDER;
        c.font = { name: "Arial", size: 9.5 };
      });
    }
    ws2.columns = Array.from({ length: 10 }, () => ({ width: 14 }));

    // Sheet 3: Top Fail Codes
    const ws3 = wb.addWorksheet("Top Mã lỗi LAB");
    ws3.addRow(["STT", "Mã lỗi / Hạng mục", "Số lần ghi nhận"]).eachCell((c) => {
      c.font = { name: "Arial", bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEA580C" } };
      c.border = THIN_BORDER;
    });
    report.topFailCodes.forEach((tc, i) => {
      ws3.addRow([i + 1, tc.code, tc.count]).eachCell((c) => {
        c.border = THIN_BORDER;
        c.font = { name: "Arial", size: 9.5 };
      });
    });
    ws3.columns = [{ width: 8 }, { width: 28 }, { width: 18 }];

    const out = await wb.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(out), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="BaoCao_DanhGia_NCU_${report.year}_TBS.xlsx"`,
      },
    });
  }

  return NextResponse.json({ report });
}

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session) || session.role === "DIRECTOR") {
    return NextResponse.json({ error: "Tài khoản ở chế độ chỉ xem (Read-only)." }, { status: 403 });
  }
  if (!["ADMIN", "LAB_MANAGER", "CLAIMS_MANAGER", "QA_LAB", "QA"].includes(session.role)) {
    return NextResponse.json({ error: "Không có quyền tải file đánh giá nhà cung ứng." }, { status: 403 });
  }

  try {
    let report: VendorQualityReport;
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      const body = (await req.json()) as { report?: VendorQualityReport };
      const raw = body?.report;
      if (
        !raw ||
        typeof raw !== "object" ||
        !raw.summary ||
        !Number.isFinite(raw.summary.totalRows) ||
        raw.summary.totalRows <= 0 ||
        !Array.isArray(raw.vendors) ||
        raw.vendors.length === 0 ||
        raw.vendors.length > 200 ||
        !Array.isArray(raw.monthlyTrend) ||
        !Array.isArray(raw.topFailCodes)
      ) {
        return NextResponse.json(
          { error: "Dữ liệu bảng tổng hợp NCU không hợp lệ hoặc trống." },
          { status: 400 }
        );
      }
      const encodedBytes = JSON.stringify(raw).length;
      if (encodedBytes > 512_000) {
        return NextResponse.json(
          { error: "Bản tổng hợp vượt quá ngưỡng 500 KB, vui lòng dùng đúng mẫu theo dõi NCU." },
          { status: 400 }
        );
      }
      report = {
        ...raw,
        updatedAt: new Date().toISOString(),
        updatedBy: session.fullName,
        sourceFileName: String(raw.sourceFileName || "upload.xlsx").slice(0, 160),
        vendors: raw.vendors.slice(0, 200),
        topFailCodes: raw.topFailCodes.slice(0, 15),
        monthlyTrend: raw.monthlyTrend.slice(0, 12),
      };
    } else {
      const formData = await req.formData();
      const file = formData.get("file");
      const isPreview = String(formData.get("preview") || "") === "1";

      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Vui lòng chọn file Excel (.xlsx)." }, { status: 400 });
      }
      if (!file.name.toLowerCase().endsWith(".xlsx")) {
        return NextResponse.json({ error: "Chỉ hỗ trợ định dạng file Excel .xlsx." }, { status: 400 });
      }

      const ab = await file.arrayBuffer();
      report = await analyzeVendorQualityWorkbook(ab, file.name, session.fullName);

      if (report.summary.totalRows === 0) {
        return NextResponse.json(
          { error: "File không có dòng dữ liệu hợp lệ nào để đánh giá nhà cung ứng." },
          { status: 400 }
        );
      }

      if (isPreview) {
        return NextResponse.json({
          preview: true,
          fileName: file.name,
          formatDetected: report.formatDetected,
          year: report.year,
          summary: report.summary,
          topFailCodes: report.topFailCodes.slice(0, 8),
          sampleVendors: report.vendors.filter((v) => !v.isInternal).slice(0, 12),
          sizeKB: Number((JSON.stringify(report).length / 1024).toFixed(1)),
        });
      }
    }

    const state = readStore();
    state.vendorQuality = report;
    const actor = toActorSnapshot(session);
    appendAuditLog(state, {
      entityType: "SETTING",
      entityId: "vendor_quality",
      action: "UPDATE",
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      afterData: {
        fileName: report.sourceFileName,
        totalRows: report.summary.totalRows,
        vendors: report.summary.externalVendors,
        overallFpyPct: report.summary.overallFpyPct,
      },
      reason: `Phân tích & cập nhật Đánh giá Nhà cung ứng từ file ${report.sourceFileName} (${report.summary.totalRows} dòng, ${report.summary.externalVendors} NCU)`,
    });
    persistStore(state);
    await waitForCloudFlush();

    return NextResponse.json({ ok: true, report });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể đọc file Excel." },
      { status: 400 }
    );
  }
}
