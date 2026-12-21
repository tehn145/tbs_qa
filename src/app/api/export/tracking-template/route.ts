import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getSessionFromCookies, toActorSnapshot } from "@/lib/auth";
import { appendAuditLog, persistStore, readStore } from "@/lib/server/store";

interface TemplateDef {
  title: string;
  filename: string;
  subtitle: string;
  headers: string[];
  sampleRow: string[];
}

const TEMPLATES: Record<string, TemplateDef> = {
  "qa-diep": {
    title: "MẪU TRACKING QA ĐẦU VÀO (STOCK) — VŨ THỊ ĐIỆP",
    filename: "Mau_Tracking_QA_Diep_Stock.xlsx",
    subtitle: "Chặt · In (Gia công/NM) · Ép (Gia công/NM/Nosew) · Thêu | Chụp ảnh cả Đạt & Không đạt",
    headers: ["Ngày kiểm", "Mã giày (Stock)", "SO / P/O", "Hạng mục (Chặt/In/Ép/Thêu)", "Nguồn (Nhà máy/Gia công/Nosew)", "ĐVT (Đôi/Chiếc/Chi tiết)", "SL Kiểm", "SL Đạt", "SL Lỗi", "Mã lỗi (C/I)", "Lỗi khác (tự nhập)", "Link/Tên ảnh Đạt & Lỗi", "Ghi chú"],
    sampleRow: ["2026-12-21", "KIPRUN-KID", "SO26-1099", "Ép", "Nosew", "Chi tiết", "50", "48", "2", "I14", "", "img_001.jpg, img_002.jpg", "Kiểm đầu ca"],
  },
  "qa-hien": {
    title: "MẪU TRACKING QA GIÀY CFM — HÀ THỊ HIỀN",
    filename: "Mau_Tracking_QA_Hien_CFM.xlsx",
    subtitle: "Mã lỗi CFM chuẩn E01–E09 (từ MÃ LỖI KIỂM GIÀY CFM CỦA HIỀN.xlsx) | ĐVT: Chiếc / Đôi | Chụp tất cả",
    headers: ["Ngày kiểm", "Mã giày CFM", "SO / P/O", "ĐVT (Chiếc/Đôi)", "SL Kiểm", "SL Đạt", "SL Lỗi", "Mã lỗi (E01–E09)", "Lỗi khác", "Link/Tên ảnh Đạt & Lỗi", "Kết luận (OK/NG)", "Ghi chú"],
    sampleRow: ["2026-12-21", "MOAB-3-CFM", "PO-470062", "Đôi", "20", "19", "1", "E02", "", "cfm_01.jpg", "NG", "Thiếu mộc gót trái"],
  },
  "qa-oai": {
    title: "MẪU TRACKING QA VẬT TƯ ĐẦU VÀO — TRẦN THANH OAI",
    filename: "Mau_Tracking_QA_Oai_VatTu.xlsx",
    subtitle: "Kiểm vật tư Da / PU / Mesh — So màu, đánh giá cấp độ, % da xài được",
    headers: ["Ngày kiểm", "Loại VT (Da/PU/Mesh)", "Mã giày / Tên VT", "Nhà cung cấp", "ĐVT (Tấm/Mét/Yard)", "SL Kiểm", "SL Đạt", "SL Lỗi", "So màu (OK/Lệch)", "Cấp độ (Da đẹp/Da xấu/OK/Không OK)", "% Da xài được", "Mã lỗi (V01–V20)", "Ảnh minh chứng", "Ghi chú"],
    sampleRow: ["2026-12-21", "Da", "1.4-1.6MM SUEDE", "PONY", "Tấm", "30", "27", "3", "OK", "Da đẹp / OK", "92%", "V05", "vt_01.jpg", "Rỗ nhẹ góc mép"],
  },
  "qa-thoa": {
    title: "MẪU TRACKING QA MẪU / THÀNH PHẨM / ĐẾ & CFA — TRẦN THỊ KIM THOA",
    filename: "Mau_Tracking_QA_Thoa_Mau_CFA.xlsx",
    subtitle: "May (3 tổ) · Gò (1 tổ) · Đế (Bonding) · Thành phẩm & CFA AQL | ĐVT: Chiếc / Đôi / Chi tiết",
    headers: ["Ngày kiểm", "Đối tượng (Mẫu/TP/Đế/CFA)", "Tổ (May 1-3/Gò 1/Đế)", "Mã giày / P/O", "ĐVT (Chiếc/Đôi/CT)", "SL Kiểm", "SL Đạt", "SL Lỗi", "Mã lỗi (M/G/D)", "Kết luận (PASS/FAIL)", "Ảnh minh chứng", "Ghi chú"],
    sampleRow: ["2026-12-21", "Giày thành phẩm", "Tổ Gò 1", "AGILITY-100", "Đôi", "40", "38", "2", "G15", "PASS", "go_01.jpg", "Kiểm cuối chuyền"],
  },
  "lab-tan": {
    title: "MẪU TRACKING LAB CẮT VẬT TƯ — THÁI THỊ TÂN",
    filename: "Mau_Tracking_LAB_Tan_CatLieu.xlsx",
    subtitle: "Cắt vật tư 3 hãng CAT · Merrell · Saucony (Chuẩn CAT/MERREL/SAUCONY TRACKING TÂN.xlsx)",
    headers: ["Ngày cắt", "Hãng (CAT/Merrell/Saucony)", "PD", "Material Name", "Colors", "Vendor", "Application", "Material Type (new material/new color/existing)", "SL cắt hôm nay", "Ghi chú"],
    sampleRow: ["2026-12-21", "CAT", "HÂN", "1.4-1.6MM SUEDE", "BLACK", "HUNG FU", "LEATHER UPPER", "new material", "5", "OK"],
  },
  "lab-spec": {
    title: "MẪU TRACKING SPEC 3.1 / 3.2 — HẢI (MERRELL) & HẰNG (CAT/SAUCONY)",
    filename: "Mau_Tracking_LAB_Spec_Hang_Hai.xlsx",
    subtitle: "Chuẩn TRACKING HẰNG HẢI LÀM TEST 3.1 3.2.xlsx — Phân loại Cần Test mới vs Dùng lại (REUSE)",
    headers: ["Ngày nhận", "Brand/Licensor", "Development Team", "Material", "Color", "Supplier", "App", "Material Type", "Submission No.", "Quyết định (NEED_TEST/REUSE)", "Season", "Requested Level", "Comment"],
    sampleRow: ["2026-12-21", "MERRELL", "TBS Merrell PD", "BC-ML0878", "BIRCH 13-0905TPG", "BOCAN", "TEXTILE UPPER", "new color", "11008434", "REUSE", "SS28", "4 - Adult Casual", "Dùng lại ID 11008434"],
  },
  "lab-long": {
    title: "MẪU TRACKING PROP 65 & 3.2 — PHẠM HOÀNG PHI LONG",
    filename: "Mau_Tracking_LAB_Long_Prop65_32.xlsx",
    subtitle: "Kiểm tra Cd / Pb & kết quả 3.2 — Có theo dõi Retest đến khi PASS",
    headers: ["Ngày nhận", "Pattern", "Stock / SKU", "SUB#", "Hãng", "Cd (PASS/FAIL)", "Pb (PASS/FAIL)", "Bonding / Flexing", "Kết quả 3.2 (PASS/FAIL)", "Lần Retest", "Người test (Hiệu...)", "Ngày hoàn thành", "Ghi chú"],
    sampleRow: ["2026-12-21", "MAIPO 3 MJ", "J00003308", "656167", "MERRELL", "PASS", "PASS", "PASS", "PASS", "1", "Bùi Văn Hiệu", "2026-12-21", "Đạt lần 1"],
  },
  "lab-uyen": {
    title: "MẪU TRACKING 3.1 & SLIP TEST — LÝ NGUYỄN PHƯƠNG UYÊN",
    filename: "Mau_Tracking_LAB_Uyen_31_Slip.xlsx",
    subtitle: "Chuẩn TỔNG HỢP 3.1 / RE.TEST / SLIP TEST (STD: ≥0.3 ≤1.25) — Có theo dõi Retest đến khi PASS",
    headers: ["Ngày", "LAB ID", "Material / Pattern", "Outsole Code", "Vendor", "Color", "Kết quả 3.1 (PASS/FAIL)", "Slip Test (PASS/FAIL)", "Mã lỗi (WTM...)", "Số thực tế", "Lần Retest", "Người test (Hiệu...)", "Ghi chú"],
    sampleRow: ["2026-12-21", "11005251", "BARE STEPS A83", "MR-1854", "FORGOOD", "BLACK", "PASS", "PASS", "", "0.98/0.5/0.74/0.34", "1", "Bùi Văn Hiệu", "Đạt STD"],
  },
  "lab-hieu": {
    title: "MẪU TRACKING THỰC HIỆN TEST HÀNG NGÀY — BÙI VĂN HIỆU",
    filename: "Mau_Tracking_LAB_Hieu_SKU.xlsx",
    subtitle: "Nhập tối giản hằng ngày — Vẫn tự động cộng KPI khi đồng nghiệp nhập kết quả PASS/FAIL",
    headers: ["Ngày test", "Hãng (CAT/Merrell/Saucony)", "SL SKU test hôm nay", "Material", "Mã giày / Stock", "Ghi chú"],
    sampleRow: ["2026-12-21", "SAUCONY", "6", "Mesh + Phylon Outsole", "S21034-210", "Hoàn thành gửi Uyên/Long nhập KQ"],
  },
  "lab-ha": {
    title: "MẪU TRACKING COMPOUNDS 3.1 & ĐẾ NHẬP KHO 3.4 — NGUYỄN THỊ THU HÀ",
    filename: "Mau_Tracking_LAB_Ha_Compound_34.xlsx",
    subtitle: "Chuẩn TRACKING 3.1 & Tracking Đế nhập kho 3.4 — Retest đến khi PASS",
    headers: ["Ngày nhận", "Loại (3.1 Compound / 3.4 Đế kho)", "Stock", "PO", "Mã khuôn đế", "Type (IP/RB)", "Pattern", "NCU / Vendor", "SL", "Lot", "Kết quả Lần 1", "Lần Retest", "Mã lỗi (WTM/ST/WH)", "Tên file báo cáo"],
    sampleRow: ["2026-12-21", "3.4 Đế kho", "J038009-M", "W34493", "MRS-1879(IP)", "IP", "MAIPO EXPLORER", "ST3", "1 ĐÔI", "2602XT", "PASS", "1", "", "BC_MRS1879.pdf"],
  },
  "lab-all": {
    title: "MẪU TRACKING TỔNG HỢP PHÒNG LAB (4 PHÒNG) — TP LAB LÊ TRƯỜNG VŨ",
    filename: "Mau_Tracking_TongHop_Phong_LAB.xlsx",
    subtitle: "Chuẩn quản trị chung 3.1 / 3.2 / T2 Công nghệ / T3–T4 Sản xuất",
    headers: ["Ngày", "Phòng LAB", "Nhân sự phụ trách", "Hãng", "Mã giày / ID", "Material", "Loại test", "Kết quả (PASS/FAIL)", "Lần Retest", "Mã lỗi (WTM/ST/WH)", "Ghi chú"],
    sampleRow: ["2026-12-21", "Lab Mẫu 3.1", "Lý Nguyễn Phương Uyên", "MERRELL", "11005251", "JW-B054", "Slip Test", "PASS", "1", "", "Đạt chuẩn"],
  },
  claims: {
    title: "MẪU TRACKING CLAIM ĐỀN TIỀN CHẤT LƯỢNG — TRẦN HOÀI BẢO",
    filename: "Mau_Tracking_Bao_Claims.xlsx",
    subtitle: "Chuẩn TRACKING BẢO CLAIMS.xlsx (Trụ sở chính · TBS Group)",
    headers: ["No", "Claim No", "TBS No", "Ship to Country", "WWW SAP No", "Style Name", "SKU", "Upper Color", "Qty", "Claim Qty", "B-Grade", "C-Grade", "Charge back (USD)", "Issues", "Ngày kiểm hàng", "Ngày xuất", "Chuyền may", "Chuyền gò", "Claim Date", "Status"],
    sampleRow: ["1", "QIR# 005268", "W34496", "PHILIPPINES", "4700626940", "AGILITY TRAIL", "J00003280", "BLACK", "1000", "65", "0", "0", "3336.02", "Sole gapping / Expanded EVA", "2026-12-10", "2026-12-15", "D3", "B6-2", "2026-12-20", "OPEN"],
  },
};

export async function GET(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const url = new URL(req.url);
  const type = url.searchParams.get("type") || "qa-diep";
  const def = TEMPLATES[type] || TEMPLATES["qa-diep"];

  const wb = new ExcelJS.Workbook();
  wb.creator = "TBS Group QMS — Trung tâm Giày Mẫu";
  wb.created = new Date();

  const ws = wb.addWorksheet("Tracking");
  const lastCol = def.headers.length;
  ws.mergeCells(1, 1, 1, lastCol);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = def.title;
  titleCell.font = { bold: true, size: 13, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF008744" } };
  titleCell.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(1).height = 28;

  ws.mergeCells(2, 1, 2, lastCol);
  const subCell = ws.getCell(2, 1);
  subCell.value = `${def.subtitle} | Địa chỉ: 5A Đường Đỗ Mười, Phường Dĩ An, TP.HCM | Tải bởi: ${session.fullName}`;
  subCell.font = { italic: true, size: 10, color: { argb: "FF475569" } };
  subCell.alignment = { vertical: "middle" };
  ws.getRow(2).height = 20;

  const headerRow = ws.addRow(def.headers);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEA580C" } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });

  const sample = ws.addRow(def.sampleRow);
  sample.eachCell((cell) => {
    cell.font = { size: 10, italic: true, color: { argb: "FF334155" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFECFDF5" } };
    cell.alignment = { vertical: "middle", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });

  ws.views = [{ state: "frozen", ySplit: 3 }];
  ws.columns = def.headers.map((h) => ({ width: Math.min(36, Math.max(15, h.length + 4)) }));

  const state = readStore();
  const actor = toActorSnapshot(session);
  appendAuditLog(state, {
    entityType: "EXPORT",
    entityId: `template_${type}`,
    action: "EXPORT",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    reason: `Tải mẫu Excel Tracking bắt buộc: ${def.filename}`,
  });
  persistStore(state);

  const buffer = await wb.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${def.filename}"`,
    },
  });
}
