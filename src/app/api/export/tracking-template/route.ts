import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getSessionFromCookies, toActorSnapshot } from "@/lib/auth";
import { appendAuditLog, persistStore, readStore } from "@/lib/server/store";
import {
  LAB_FAILURE_CODES,
  LAB_SPEC_TEST_LABELS,
  LAB_WORKFLOW_LABELS,
  UNIT_LABELS,
} from "@/types/qms";

interface TemplateDef {
  title: string;
  filename: string;
  reportFilename: string;
  subtitle: string;
  headers: string[];
  sampleRows: string[][];
  validations?: Record<number, string>; // 1-based column index -> "A,B,C"
  defectCol?: number; // 1-based column index -> Excel dropdown linked to Sheet 2 defect list!
  defectCategoryFilter?: string[]; // defect category IDs for Sheet 2 reference
  includeLabFailures?: boolean;
  guideNotes: string[];
}

const QA_ZONES_VAL = `"Đầu vào,Chặt,In,Ép,Thêu,Giày CFM (Conform),Mũ,Đế,Gò,Thành phẩm"`;
const SHIFT_VAL = `"Sáng,Chiều,Tăng ca"`;
const UNIT_VAL = `"Đôi,Chiếc,Chi tiết,Tấm,Feet"`;
const BRAND_VAL = `"CAT,MERRELL,SAUCONY,OTHER"`;
const SPEC_VAL = `"Test Color,Test Complete,Dùng lại"`;
const RES_VAL = `"PASS,FAIL,PENDING"`;
const STAGE_VAL = `"Test lần đầu,Retest"`;

const TEMPLATES: Record<string, TemplateDef> = {
  "qa-unified": {
    title: "MẪU TRACKING QA THỐNG NHẤT — DÙNG CHUNG TOÀN BỘ PHẬN QA",
    filename: "Mau_Tracking_QA_ThongNhat_TBS.xlsx",
    reportFilename: "BaoCao_ThucTe_QA_ThongNhat_TBS.xlsx",
    subtitle: "1 mẫu chuẩn duy nhất cho Chặt/In/Ép/Thêu, Giày CFM (Conform), Vật tư (Da/PU/Mesh) & Mẫu/Mũ/Đế/Gò/TP — Upload trực tiếp lên web!",
    headers: ["Ngày kiểm", "Khu", "Công đoạn", "Mã Stock (IN HOA)", "Pattern Name (IN HOA)", "Khung giờ", "ĐVT", "SL Kiểm", "SL Đạt", "SL Lỗi", "Mã lỗi", "Loại VT", "So màu", "Cấp độ", "% Xài được", "Ghi chú"],
    sampleRows: [
      ["2026-12-22", "Chặt", "Chặt", "KIPRUN-KID", "KIPRUN KID GRIP", "Sáng", "Chi tiết", "50", "48", "2", "C04 (2)", "", "", "", "", "Chi tiết kiểm đầu ca"],
      ["2026-12-22", "Giày CFM (Conform)", "Kiểm giày CFM (Conform)", "MOAB-3-CFM", "MOAB 3 MID WP", "Chiều", "Đôi", "20", "19", "1", "E07 (1)", "", "", "", "", "Khác màu (mã E07 mới)"],
      ["2026-12-22", "Đầu vào", "Kiểm vật tư Da / PU / Mesh", "SUEDE-1416", "SUEDE BLACK PONY", "Sáng", "Tấm", "30", "28", "2", "V05 (2)", "Da", "OK", "Da đẹp / OK", "92%", "Mặc định Da / PU / Mesh"],
    ],
    validations: {
      2: QA_ZONES_VAL,
      3: `"Chặt,Lạng,Cán dán,In nhà máy,In gia công,Ép nhà máy,Ép gia công,Ép Nosew,Thêu,Kiểm giày CFM (Conform),Kiểm vật tư Da / PU / Mesh,May mũ,Đế Bonding,Gò,Thành phẩm,Khác"`,
      6: SHIFT_VAL,
      7: UNIT_VAL,
      12: `"Da,PU,Mesh,Khác"`,
      13: `"OK,Lệch màu"`,
      14: `"Da đẹp / OK,Da xấu / Lưu ý,Không OK"`,
    },
    defectCategoryFilter: ["cat-input", "cat-cfm", "cat-cut", "cat-print", "cat-stitch", "cat-sole", "cat-last"],
    guideNotes: [
      "MẪU THỐNG NHẤT: Mọi nhân sự QA chỉ cần dùng đúng 1 file này rồi bấm 'Upload Excel (.xlsx)' trên web để tự động đẩy dữ liệu — không cần nhập tay lại.",
      "Mã Stock & Pattern Name viết IN HOA (hệ thống cũng tự động chuyển IN HOA khi upload).",
      "Khung giờ chỉ gồm 3 ca: Sáng / Chiều / Tăng ca.",
      "Cột Mã lỗi hỗ trợ định dạng 'E02 (1), C04 (2)' hoặc nhập lỗi khác. Đạt (OK) không cần chụp ảnh; chỉ Không đạt mới chụp minh chứng trên web.",
    ],
  },
  "lab-unified": {
    title: "MẪU TRACKING LAB THỐNG NHẤT (3.1 & 3.2) — UPLOAD TỰ ĐỘNG",
    filename: "Mau_Tracking_LAB_ThongNhat_TBS.xlsx",
    reportFilename: "BaoCao_ThucTe_LAB_ThongNhat_TBS.xlsx",
    subtitle: "1 mẫu chuẩn duy nhất cho toàn chuỗi: Hằng/Hải (Test Color/Complete) → Hiệu (Tiến hành test) → Long/Uyên/Hà (KQ & Retest)",
    headers: ["Ngày", "Hãng", "Loại yêu cầu", "Stock / ID", "SUB#", "Material Name", "Color", "Vendor", "Application", "Loại test", "Lần thứ", "Kết quả", "Cd", "Pb", "Slip Test", "Mã lỗi LAB", "Số thực tế", "Phòng LAB", "Ghi chú"],
    sampleRows: [
      ["2026-12-22", "MERRELL", "Test Color", "J038275", "21004551", "CORBETT WP LEATHER", "EARTHEN", "PONY", "Leather Upper", "Test lần đầu", "1", "PENDING", "", "", "", "", "", "Lab 3.1", "Hải gửi thẳng Hiệu test"],
      ["2026-12-22", "CAT", "Test Complete", "P111271", "14012880", "22MM HY-4884 GORE", "TUFFET", "LỰC THIÊN", "Gore", "Test lần đầu", "1", "PENDING", "", "", "", "", "", "Lab 3.1", "Hằng gửi thẳng Hiệu test"],
      ["2026-12-22", "SAUCONY", "Test Complete", "S71040-1", "656167", "RIDE MILLENNIUM", "BLACK", "BOCAN", "Whole Shoe", "Retest", "2", "PASS", "PASS", "PASS", "PASS", "", "5.1 / STD:4.5", "Lab 3.2", "Long nhập KQ Prop 65"],
    ],
    validations: {
      2: BRAND_VAL,
      3: SPEC_VAL,
      10: STAGE_VAL,
      12: RES_VAL,
      13: `"PASS,FAIL,N/A"`,
      14: `"PASS,FAIL,N/A"`,
      15: `"PASS,FAIL,N/A"`,
      18: `"Lab 3.1,Lab 3.2"`,
    },
    includeLabFailures: true,
    guideNotes: [
      "QUY TRÌNH 3 BƯỚC MỚI (ĐÃ BỎ BƯỚC TÂN CẮT LIỆU): Hằng/Hải → Hiệu tiến hành test → Long/Uyên/Hà nhập kết quả.",
      "Hằng/Hải upload cột Loại yêu cầu (Test Color / Test Complete / Dùng lại) — để Kết quả trống hoặc PENDING, hệ thống tự chuyển thẳng cho Hiệu.",
      "Long/Uyên/Hà upload kết quả PASS/FAIL, chọn Loại test (Test lần đầu / Retest), Lần thứ mấy, và Mã lỗi LAB (xem đủ 35 mã ở Sheet 2).",
    ],
  },
  "qa-diep": {
    title: "QA CHI TIẾT MÃ GIÀY — CHẶT · IN · ÉP · THÊU",
    filename: "Mau_Tracking_QA_ChiTiet_ChatInEpTheu.xlsx",
    reportFilename: "BaoCao_ThucTe_QA_ChiTiet_ChatInEpTheu.xlsx",
    subtitle: "Mẫu siêu gọn 9 cột (tự tính SL Đạt & % RFT trên web) · Chọn Mã lỗi thả xuống C01–C20 / I01–I21",
    headers: ["Ngày kiểm", "Công đoạn", "Mã Stock", "Pattern Name", "Khung giờ", "ĐVT", "SL Kiểm", "SL Lỗi", "Mã lỗi"],
    sampleRows: [],
    validations: { 2: `"Chặt,Lạng,Cán dán,In nhà máy,In gia công,Ép nhà máy,Ép gia công,Ép Nosew,Thêu,Khác"`, 5: SHIFT_VAL, 6: UNIT_VAL },
    defectCol: 9,
    defectCategoryFilter: ["cat-cut", "cat-print"],
    guideNotes: [
      "Chỉ cần điền 9 cột ngắn gọn — hệ thống tự tính SL Đạt và % RFT.",
      "Cột 'Mã lỗi': bấm mũi tên thả xuống chọn C01–C20 / I01–I21, hoặc chọn/tự gõ KHÁC (lỗi khác).",
      "Đạt (SL Lỗi = 0) không cần chụp ảnh · Chỉ phiếu có lỗi mới vào web bổ sung ảnh sau.",
    ],
  },
  "qa-hien": {
    title: "QA GIÀY CFM (CONFORM — MÃ LỖI E01–E09)",
    filename: "Mau_Tracking_QA_Giay_CFM_Conform.xlsx",
    reportFilename: "BaoCao_ThucTe_QA_Giay_CFM_Conform.xlsx",
    subtitle: "Mẫu siêu gọn 8 cột (tự tính SL Đạt & % RFT trên web) · Chọn Mã lỗi thả xuống E01–E09",
    headers: ["Ngày kiểm", "Mã Stock", "Pattern Name", "Khung giờ", "ĐVT", "SL Kiểm", "SL Lỗi", "Mã lỗi"],
    sampleRows: [],
    validations: { 4: SHIFT_VAL, 5: `"Đôi,Chiếc"` },
    defectCol: 8,
    defectCategoryFilter: ["cat-cfm"],
    guideNotes: [
      "Chỉ cần điền 8 cột ngắn gọn — hệ thống tự tính SL Đạt và % RFT.",
      "Cột 'Mã lỗi': bấm mũi tên thả xuống chọn E01–E09 (E07: Khác màu · E09: Khác màu đế), hoặc chọn/tự gõ KHÁC (lỗi khác).",
      "Đạt (SL Lỗi = 0) không cần chụp ảnh · Chỉ phiếu có lỗi mới vào web bổ sung ảnh sau.",
    ],
  },
  "qa-oai": {
    title: "QA VẬT TƯ ĐẦU VÀO (DA / PU / MESH)",
    filename: "Mau_Tracking_QA_VatTu_DaPUMesh.xlsx",
    reportFilename: "BaoCao_ThucTe_QA_VatTu_DaPUMesh.xlsx",
    subtitle: "Mẫu siêu gọn 11 cột (tự tính SL Đạt & % RFT trên web) · ĐVT Da là Feet · Chọn Mã lỗi V01–V20",
    headers: ["Ngày kiểm", "Mã SAP", "Tên vật tư", "Loại VT", "Khung giờ", "ĐVT", "SL Kiểm", "SL Lỗi", "So màu", "% Xài được", "Mã lỗi"],
    sampleRows: [],
    validations: { 4: `"Da,PU,Mesh,Khác"`, 5: SHIFT_VAL, 6: UNIT_VAL, 9: `"OK,Lệch màu"` },
    defectCol: 11,
    defectCategoryFilter: ["cat-input"],
    guideNotes: [
      "Nhập Mã SAP và Tên vật tư (hệ thống tự chuyển IN HOA, tự tính SL Đạt & % RFT).",
      "ĐVT kiểm da chuẩn là Feet / Tấm. Cột 'Mã lỗi': chọn thả xuống V01–V20, hoặc chọn/tự gõ KHÁC (lỗi khác).",
      "Đạt (SL Lỗi = 0) không cần chụp ảnh · Chỉ phiếu có lỗi mới vào web bổ sung ảnh sau.",
    ],
  },
  "qa-thoa": {
    title: "QA MẪU · MŨ · ĐẾ · GÒ · THÀNH PHẨM",
    filename: "Mau_Tracking_QA_Mau_MuDeGoTP.xlsx",
    reportFilename: "BaoCao_ThucTe_QA_Mau_MuDeGoTP.xlsx",
    subtitle: "Mẫu siêu gọn 9 cột (tự tính SL Đạt & % RFT trên web) · Chọn Mã lỗi thả xuống M / D / G",
    headers: ["Ngày kiểm", "Công đoạn", "Mã Stock", "Pattern Name", "Khung giờ", "ĐVT", "SL Kiểm", "SL Lỗi", "Mã lỗi"],
    sampleRows: [],
    validations: { 2: `"May mũ,Đế Bonding,Gò,Thành phẩm,Khác"`, 5: SHIFT_VAL, 6: UNIT_VAL },
    defectCol: 9,
    defectCategoryFilter: ["cat-stitch", "cat-sole", "cat-last"],
    guideNotes: [
      "Chỉ cần điền 9 cột ngắn gọn — hệ thống tự tính SL Đạt và % RFT.",
      "Cột 'Mã lỗi': bấm mũi tên thả xuống chọn M01–M29 / D01–D16 / G01–G26, hoặc chọn/tự gõ KHÁC (lỗi khác).",
      "Đạt (SL Lỗi = 0) không cần chụp ảnh · Chỉ phiếu có lỗi mới vào web bổ sung ảnh sau.",
    ],
  },
  "lab-spec": {
    title: "TRACKING SPEC HẰNG & HẢI (KẾ THỪA MẪU GỐC — ĐÃ XÓA DỮ LIỆU)",
    filename: "Mau_Tracking_Hang_Hai_Spec_Trong.xlsx",
    reportFilename: "BaoCao_ThucTe_Spec_Hang_Hai.xlsx",
    subtitle: "Đúng 11 cột gốc từ TRACKING HẰNG HẢI LÀM TEST 3.1 3.2.xlsx · Upload lên web hệ thống tự lấy cột Comment chuyển thẳng Hiệu test",
    headers: ["Brand/Licensor", "Development Team", "Material", "Color", "Supplier", "App", "material type", "Submission No.", "Comment", "Season", "Requested performance level"],
    sampleRows: [],
    validations: { 1: `"Cat Footwear,Merrell,Saucony"`, 7: `"new material,new color,new color/share,existing,existing/share"` },
    guideNotes: [
      "Mẫu này kế thừa đúng 11 cột gốc từ file TRACKING HẰNG HẢI LÀM TEST 3.1 3.2.xlsx và đã xóa sạch dữ liệu cũ.",
      "Chỉ cần điền thông tin (quan trọng nhất là cột Comment) rồi bấm Upload Excel (.xlsx) trên web.",
      "Sau khi upload, Hiệu chỉ cần nhấn 1 nút 'Bắt đầu test' là chuyển thẳng sang bên nhập kết quả.",
    ],
  },
  "lab-prop65": {
    title: "TRACKING PROP 65 — LONG (CHỈ LẤY STOCK · COLLECTION NAME · STATUS)",
    filename: "Mau_Tracking_Prop65_Long_Trong.xlsx",
    reportFilename: "BaoCao_ThucTe_Prop65_Long.xlsx",
    subtitle: "Mẫu gọn thừa kế từ TRACKING TES PROP 65 - LONG.xlsx (đã xóa dữ liệu) · Upload riêng cho Prop 65",
    headers: ["SKU/ STOCKS", "COLLECTION NAME", "STATUS"],
    sampleRows: [],
    validations: { 3: `"COMPLETE,WAITING,PENDING,PASS,FAIL"` },
    guideNotes: [
      "Chỉ cần 3 cột chính: SKU/ STOCKS, COLLECTION NAME, STATUS.",
      "Upload riêng tại trang 'Prop 65 & RSL'.",
    ],
  },
  "lab-rsl": {
    title: "TRACKING RSL — TEST HÓA CHẤT & AN TOÀN",
    filename: "Mau_Tracking_RSL_Trong.xlsx",
    reportFilename: "BaoCao_ThucTe_RSL.xlsx",
    subtitle: "Mẫu gọn dùng riêng cho báo cáo RSL · Tự thống kê số báo cáo theo ngày",
    headers: ["SKU/ STOCKS", "COLLECTION NAME", "STATUS", "DATE"],
    sampleRows: [],
    validations: { 3: `"COMPLETE,WAITING,PENDING,PASS,FAIL"` },
    guideNotes: [
      "Điền hoặc copy-paste dữ liệu RSL vào 4 cột: SKU/ STOCKS, COLLECTION NAME, STATUS, DATE.",
      "Upload tại trang 'Prop 65 & RSL' (chế độ xem trước trước khi lưu).",
    ],
  },
  "lab-tan": {
    title: "TRACKING CẮT VẬT TƯ LAB — THÁI THỊ TÂN",
    filename: "Mau_Tracking_LAB_Tan_CatLieu.xlsx",
    reportFilename: "BaoCao_ThucTe_LAB_Tan_CatLieu.xlsx",
    subtitle: "Mẫu trắng 6 cột — Chị Tân copy dữ liệu dán vào rồi Upload lên hệ thống mỗi ngày",
    headers: ["Material", "COLORS", "VENDOR", "APPLICATION", "Material Type", "NGÀY CẮT"],
    sampleRows: [],
    guideNotes: [
      "Mẫu trắng gồm đúng 6 cột: Material, COLORS, VENDOR, APPLICATION, Material Type, NGÀY CẮT.",
      "Copy dữ liệu hằng ngày dán vào từ dòng 5 rồi Upload thẳng lên web (hệ thống tự lọc dòng trùng).",
    ],
  },
  "lab-hieu": {
    title: "LAB BƯỚC 3: TIẾN HÀNH TEST — BÙI VĂN HIỆU (CHƯA NHẬP KẾT QUẢ)",
    filename: "Mau_Tracking_LAB_Hieu_TienHanhTest.xlsx",
    reportFilename: "BaoCao_ThucTe_LAB_Hieu_TienHanhTest.xlsx",
    subtitle: "Nhận mẫu Tân đã cắt → cập nhật tiến hành test → chuyển Long / Uyên / Hà nhập kết quả PASS/FAIL",
    headers: ["Ngày test", "Hãng", "Stock / ID", "Material Name", "SL SKU", "Người cắt", "Trạng thái luồng", "Ghi chú"],
    sampleRows: [
      ["2026-12-22", "SAUCONY", "S21034-210", "BC-ML0878 MESH", "1", "Thái Thị Tân", "Đã test — Chờ nhập KQ", "Chuyển Uyên nhập KQ 3.1"],
      ["2026-12-22", "MERRELL", "J00003308", "DLS2158 WP TEXTILE", "1", "Thái Thị Tân", "Hiệu đang tiến hành test", "Đang chạy máy gập"],
    ],
    validations: { 2: BRAND_VAL },
    guideNotes: [
      "Anh Hiệu KHÔNG cần nhập PASS/FAIL — chỉ cập nhật đã tiến hành test / đã test xong.",
      "Sau khi bấm 'Đã test xong', mẫu tự chạy sang hàng đợi của Long, Uyên, Hà.",
    ],
  },
  "lab-long": {
    title: "LAB BƯỚC 4: KẾT QUẢ 3.2 & PROP 65 (Cd / Pb) — PHẠM HOÀNG PHI LONG",
    filename: "Mau_Tracking_LAB_Long_Prop65_32.xlsx",
    reportFilename: "BaoCao_ThucTe_LAB_Long_Prop65_32.xlsx",
    subtitle: "Nhập kết quả PASS/FAIL · Test lần đầu / Retest (lần N) · Mã lỗi · Báo cáo Prop 65 (Cd & Pb)",
    headers: ["Ngày", "SUB#", "Stock / SKU", "Hãng", "Collection / Material", "Loại test", "Lần thứ", "Cd", "Pb", "Kết quả 3.2", "Mã lỗi", "Số thực tế", "Người test", "Ngày HT"],
    sampleRows: [
      ["2026-12-22", "656167", "S71040-1", "SAUCONY", "Ride Millennium", "Test lần đầu", "1", "PASS", "PASS", "PASS", "", "Đạt toàn bộ", "Bùi Văn Hiệu", "2026-12-22"],
      ["2026-12-22", "656968", "S21034-210", "SAUCONY", "Cohesion 18", "Retest", "2", "PASS", "FAIL", "FAIL", "WTM281: Bonding (Test keo)", "Toe L:3.2 / STD:4.0", "Bùi Văn Hiệu", "2026-12-22"],
    ],
    validations: { 4: BRAND_VAL, 6: STAGE_VAL, 8: RES_VAL, 9: RES_VAL, 10: RES_VAL },
    includeLabFailures: true,
    guideNotes: [
      "Bắt buộc chọn Loại test (Test lần đầu / Retest) và Lần thứ mấy.",
      "Nếu FAIL: chọn đúng mã lỗi trong 35 mã chuẩn WTM / ST / WH (xem Sheet 2).",
      "Prop 65: kiểm soát cả Cd và Pb.",
    ],
  },
  "lab-uyen": {
    title: "LAB BƯỚC 4: KẾT QUẢ 3.1 & SLIP TEST — LÝ NGUYỄN PHƯƠNG UYÊN",
    filename: "Mau_Tracking_LAB_Uyen_31_Slip.xlsx",
    reportFilename: "BaoCao_ThucTe_LAB_Uyen_31_Slip.xlsx",
    subtitle: "3.1 Results & Slip Test (STD ≥0.3 ≤1.25) · Test lần đầu / Retest · 35 mã lỗi WTM/ST/WH",
    headers: ["Ngày", "LAB ID / Stock", "Hãng", "Material / Pattern", "Outsole Code", "Loại test", "Lần thứ", "Kết quả", "Slip Test", "Mã lỗi", "Số thực tế", "Người test", "Ghi chú"],
    sampleRows: [
      ["2026-12-22", "11005251", "MERRELL", "JW-B054 250G", "MR-1854", "Test lần đầu", "1", "PASS", "PASS", "", "0.98/0.5/0.74/0.34", "Bùi Văn Hiệu", "Đạt STD"],
      ["2026-12-22", "646135", "MERRELL", "ST-PD40f-08", "", "Retest", "2", "FAIL", "N/A", "WTM30: Lực xé (Tear strength)", "W:3.6 / STD:4.5", "Bùi Văn Hiệu", "Chờ Retest lần 3"],
    ],
    validations: { 3: BRAND_VAL, 6: STAGE_VAL, 8: RES_VAL, 9: `"PASS,FAIL,N/A"` },
    includeLabFailures: true,
    guideNotes: [
      "Slip Test chuẩn: ≥0.3 và ≤1.25.",
      "Chọn rõ Test lần đầu hoặc Retest + số lần test.",
    ],
  },
  "lab-ha": {
    title: "LAB BƯỚC 4: COMPOUNDS 3.1 · ĐẾ KHO 3.4 · IN ÉP — NGUYỄN THỊ THU HÀ",
    filename: "Mau_Tracking_LAB_Ha_Compound_34.xlsx",
    reportFilename: "BaoCao_ThucTe_LAB_Ha_Compound_34.xlsx",
    subtitle: "Test lần đầu / Retest đến khi đạt · Mã khuôn đế · IP/RB · File báo cáo đính kèm",
    headers: ["Ngày", "Stock / ID", "PO / Số Lab", "Mã khuôn đế", "Type (IP/RB)", "Material / Pattern", "Loại test", "Lần thứ", "Kết quả", "Mã lỗi", "Số thực tế", "File báo cáo", "Ghi chú"],
    sampleRows: [
      ["2026-12-22", "J038009-M", "W34493", "MRS-1879(IP)", "IP", "MAIPO EXPLORER", "Test lần đầu", "1", "PASS", "", "Hardness 48", "BC_MRS1879.pdf", "Đạt"],
      ["2026-12-22", "SA-2567-1", "LAB-01", "SA-2567-1", "Compound", "LANCER RUN", "Retest", "2", "FAIL", "WH-02: Co rút (Shrinkage)", "Slab 2.4% / STD ≤2%", "BC_SA2567.pdf", "Retest lần 3"],
    ],
    validations: { 5: `"IP,RB,Compound,Print"`, 7: STAGE_VAL, 9: RES_VAL },
    includeLabFailures: true,
    guideNotes: [
      "WTM31 cho In/Ép là mục test tham khảo.",
      "Ghi rõ tên file báo cáo đính kèm để truy vết.",
    ],
  },
  "lab-all": {
    title: "TỔNG HỢP PHÒNG LAB (3.1 & 3.2) — TP LAB LÊ TRƯỜNG VŨ",
    filename: "Mau_Tracking_TongHop_Phong_LAB.xlsx",
    reportFilename: "BaoCao_ThucTe_TongHop_Phong_LAB.xlsx",
    subtitle: "Toàn bộ chuỗi quy trình Hải/Hằng → Tân → Hiệu → Long/Uyên/Hà",
    headers: ["Số phiếu", "Ngày", "Phòng LAB", "Trạng thái luồng", "Hãng", "Stock / ID", "Material", "Loại test", "Lần thứ", "Kết quả", "Mã lỗi", "Người lập", "Người cắt", "Người test", "Người nhập KQ"],
    sampleRows: [
      ["LAB-20261222-P01", "2026-12-22", "Lab 3.1", "Chờ Tân cắt liệu", "MERRELL", "J038275", "CORBETT WP LEATHER", "Test lần đầu", "1", "PENDING", "", "Nguyễn Thị Hải", "", "", ""],
    ],
    validations: { 3: `"Lab 3.1,Lab 3.2"`, 5: BRAND_VAL, 8: STAGE_VAL, 10: RES_VAL },
    includeLabFailures: true,
    guideNotes: ["Báo cáo liên kết tự động cả 4 bước trong phòng LAB Mẫu 3.1 & 3.2."],
  },
  claims: {
    title: "TRACKING CLAIM ĐỀN TIỀN CHẤT LƯỢNG — TRẦN HOÀI BẢO",
    filename: "Mau_Tracking_Bao_Claims.xlsx",
    reportFilename: "BaoCao_ThucTe_Claims_Bao.xlsx",
    subtitle: "Chuẩn TRACKING BẢO CLAIMS.xlsx · Theo dõi đền tiền USD/VND & trạng thái CAPA",
    headers: ["Claim No", "TBS No", "Năm", "Thị trường", "SAP / PO", "Style", "SKU", "Khách hàng", "Qty Lô", "Claim Qty", "Chuyền may", "Chuyền gò", "USD", "VND", "Lỗi Claim", "Trạng thái", "Miễn phạt"],
    sampleRows: [
      ["QIR# 005268", "W34496", "2026", "PHILIPPINES", "4700626940", "AGILITY TRAIL", "J00003280", "WWW", "1000", "65", "D3", "B6-2", "3336.02", "84901709", "Expanded EVA / Sole gapping", "OPEN", "Không"],
    ],
    validations: { 16: `"OPEN,INVESTIGATING,CAPA_PENDING,CLOSED"`, 17: `"Không,Dismissed"` },
    guideNotes: ["Claim Dismissed (Miễn phạt) được tách riêng không cộng vào tổng thiệt hại phải đền."],
  },
  "vendor-eval": {
    title: "MẪU TRACKING ĐÁNH GIÁ CHẤT LƯỢNG NHÀ CUNG ỨNG (NCU)",
    filename: "Mau_Tracking_DanhGia_NCU_TBS.xlsx",
    reportFilename: "BaoCao_DanhGia_NCU_TBS.xlsx",
    subtitle: "Dùng cho Phát triển, Sản xuất & PLM — Thả file vào mục Đánh giá NCU để tự chấm điểm A/B/C/D & FPY%",
    headers: [
      "Nguồn",
      "Ngày nhận mẫu",
      "Ngày hoàn thành",
      "Tháng",
      "Tuần",
      "Tên NCU (Vendor)",
      "Loại vật tư",
      "Mã SAP / ID",
      "Tên vật tư",
      "Màu sắc",
      "KQ Lần 1",
      "KQ Cuối",
      "Mã lỗi / Nguyên nhân FAIL",
      "Trạng thái xử lý",
      "Ghi chú",
    ],
    sampleRows: [
      ["Sản xuất", "2026-12-22", "2026-12-25", "12", "52", "HUA CHANG", "PU UPPER", "P12WL13491", "1.4MM CHOISE PU", "BLACK", "PASS", "PASS", "", "Hoàn thành", "Mẫu đạt ngay lần 1"],
      ["PLM", "2026-12-22", "2026-12-26", "12", "52", "LIEN CHAU", "WEBBING", "P12WN39464", "15MM WEBBING", "WHITE", "FAIL", "PASS", "WTM260: BIẾN VÀNG 3.0/STD ≥4.5", "Hoàn thành", "Retest lần 2 đạt"],
      ["Phát triển Fail", "2026-12-23", "", "12", "52", "LUC THIEN", "BINDING", "14000312", "15MM ST-01", "PIGEON", "FAIL", "FAIL", "WTM305: HÚT NƯỚC 150/STD ≤10mm", "Đang xử lý", "Chờ NCU khắc phục"],
    ],
    validations: {
      1: `"Phát triển Fail,Sản xuất,PLM"`,
      11: `"PASS,OVERRIDE,FAIL,REJECT"`,
      12: `"PASS,OVERRIDE,FAIL,REJECT"`,
      14: `"Hoàn thành,Đang xử lý"`,
    },
    includeLabFailures: true,
    guideNotes: [
      "CÁCH DÙNG: Giữ nguyên dòng tiêu đề (dòng 4). Có thể xóa 3 dòng mẫu (dòng 5–7) rồi dán dữ liệu mới từ dòng 5 trở xuống.",
      "HỆ THỐNG TỰ CHUẨN HÓA TÊN NCU (VD: 'TAI SHENG' = 'TAISHENG', 'LUC THIEN CO.,LTD, VIETNAM (131488)' = 'LUC THIEN').",
      "CÁCH CHẤM ĐIỂM NCU (THANG 100): FPY% lần đầu (45đ) + Tỉ lệ FAIL cuối (25đ) + Tỉ lệ Retest (10đ) + Lỗi Phát triển (10đ) + Lead Time SLA (10đ).",
      "XẾP HẠNG: A (≥90đ Xuất sắc) · B (78–89.9đ Đạt) · C (65–77.9đ Cần cải thiện / yêu cầu CAPA) · D (<65đ Rủi ro cao / siết kiểm đầu vào).",
      "Ngoài mẫu chuẩn này, hệ thống VẪN hỗ trợ thả trực tiếp file tổng hợp 3 sheet gốc ('Tracking Phát triển Fail', 'Tracking sản xuất', 'Tracking PLM 1').",
    ],
  },
};

function styleResultCell(cell: ExcelJS.Cell, val: string) {
  const up = val.toUpperCase();
  if (up === "PASS" || up === "ĐẠT" || up === "HOÀN THÀNH" || up === "OK" || up === "CLOSED") {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCFCE7" } };
    cell.font = { bold: true, size: 10, color: { argb: "FF166534" } };
  } else if (up === "FAIL" || up === "LỖI" || up.includes("FAIL")) {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } };
    cell.font = { bold: true, size: 10, color: { argb: "FF991B1B" } };
  } else if (up.includes("CHỜ KQ") || up === "PENDING") {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3E8FF" } };
    cell.font = { bold: true, size: 10, color: { argb: "FF6B21A8" } };
  } else if (up.includes("CHỜ") || up.includes("ĐANG")) {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } };
    cell.font = { bold: true, size: 10, color: { argb: "FF92400E" } };
  }
}

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFCBD5E1" } },
  bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
  left: { style: "thin", color: { argb: "FFCBD5E1" } },
  right: { style: "thin", color: { argb: "FFCBD5E1" } },
};

export async function GET(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const url = new URL(req.url);
  const type = url.searchParams.get("type") || "qa-diep";
  const mode = url.searchParams.get("mode") === "report" ? "report" : "template";
  const def = TEMPLATES[type];
  if (!def) {
    return NextResponse.json({ error: "Loại mẫu Tracking không hợp lệ." }, { status: 400 });
  }

  // Strict RBAC for live reports
  const isExec = session.role === "ADMIN" || session.role === "DIRECTOR";
  const state = readStore();
  if (mode === "report" && !isExec) {
    if (type.startsWith("lab-") && session.role !== "LAB_MANAGER" && session.role !== "QA_LAB") {
      return NextResponse.json({ error: "Không đủ quyền tải báo cáo LAB." }, { status: 403 });
    }
    if (type === "claims" && session.role !== "CLAIMS_MANAGER") {
      return NextResponse.json({ error: "Chỉ Bảo (Claims), PGĐ QLCL hoặc Admin được tải báo cáo Claims." }, { status: 403 });
    }
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = "TBS Group QMS — Trung tâm Giày Mẫu";
  wb.created = new Date();

  const sheetName = mode === "report" ? "Báo cáo thực tế" : "Tracking Mẫu";
  const ws = wb.addWorksheet(sheetName, {
    pageSetup: { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  const lastCol = def.headers.length;

  // Row 1: Branded TBS Green Banner
  ws.mergeCells(1, 1, 1, lastCol);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = `${mode === "report" ? "[BÁO CÁO THỰC TẾ] " : "[MẪU TRACKING] "}${def.title}`;
  titleCell.font = { name: "Arial", bold: true, size: 13, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF008744" } };
  titleCell.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(1).height = 32;

  // Row 2: Subtitle & metadata
  ws.mergeCells(2, 1, 2, lastCol);
  const subCell = ws.getCell(2, 1);
  subCell.value = `${def.subtitle} | 5A Đường Đỗ Mười, P. Dĩ An, TP.HCM | Xuất bởi: ${session.fullName} (${new Date().toLocaleDateString("vi-VN")})`;
  subCell.font = { name: "Arial", italic: true, size: 9.5, color: { argb: "FF065F46" } };
  subCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFECFDF5" } };
  subCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(2).height = 22;

  // Row 3: Quick note / KPI strip
  ws.mergeCells(3, 1, 3, lastCol);
  const infoCell = ws.getCell(3, 1);
  infoCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
  infoCell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF334155" } };
  infoCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(3).height = 20;

  // Row 4: Table Headers
  const headerRow = ws.addRow(def.headers);
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.font = { name: "Arial", bold: true, size: 9.5, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: mode === "report" ? "FF065F46" : "FFEA580C" } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = THIN_BORDER;
  });

  if (mode === "template") {
    infoCell.value =
      def.sampleRows.length === 0
        ? "Mẫu sạch (đã xóa toàn bộ dữ liệu cũ) — anh/chị điền trực tiếp từ dòng 5 rồi bấm 'Upload Excel (.xlsx)' lên hệ thống."
        : "Hướng dẫn: Dòng 5+ là dữ liệu mẫu tham khảo (có thể xóa khi nhập). Các dòng bên dưới đã cài sẵn Dropdown chọn nhanh & xem mã lỗi tại Sheet 2.";
    for (const sRow of def.sampleRows) {
      const r = ws.addRow(sRow);
      r.height = 21;
      r.eachCell((cell, colNum) => {
        cell.font = { name: "Arial", size: 9.5, italic: true, color: { argb: "FF1E293B" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0FDF4" } };
        cell.alignment = { vertical: "middle", wrapText: true };
        cell.border = THIN_BORDER;
        if (typeof cell.value === "string") styleResultCell(cell, cell.value);
        void colNum;
      });
    }
    // Add clean formatted blank rows + Excel data validation dropdowns (150 rows when defect dropdown enabled)
    const blankRowCount = def.defectCol ? 150 : 30;
    for (let i = 0; i < blankRowCount; i++) {
      const blank = ws.addRow(new Array(lastCol).fill(""));
      blank.height = 20;
      const zebra = i % 2 === 1 ? "FFF8FAFC" : "FFFFFFFF";
      for (let c = 1; c <= lastCol; c++) {
        const cell = blank.getCell(c);
        cell.font = { name: "Arial", size: 9.5 };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: zebra } };
        cell.border = THIN_BORDER;
        cell.alignment = { vertical: "middle", wrapText: true };
        if (def.validations?.[c]) {
          cell.dataValidation = {
            type: "list",
            allowBlank: true,
            formulae: [def.validations[c]],
          };
        }
      }
    }
  } else {
    // REAL LIVE REPORT MODE
    let dataRows: (string | number)[][] = [];
    if (type.startsWith("qa-")) {
      const ownerId =
        type === "qa-diep" ? "u-diep" : type === "qa-hien" ? "u-hien" : type === "qa-oai" ? "u-oai" : type === "qa-thoa" ? "u-thoa" : null;
      const qcList = state.qcInspections.filter((q) => !q.isDeleted && (!ownerId || q.createdBy === ownerId));
      const totChecked = qcList.reduce((s, r) => s + r.checkedQty, 0);
      const totPass = qcList.reduce((s, r) => s + r.passedQty, 0);
      const totDef = qcList.reduce((s, r) => s + r.defectiveQty, 0);
      infoCell.value = `Tổng phiếu: ${qcList.length}  |  Tổng kiểm: ${totChecked}  |  Đạt: ${totPass}  |  Lỗi: ${totDef}  |  RFT TB: ${totChecked > 0 ? ((totPass / totChecked) * 100).toFixed(1) : 100}%`;
      dataRows = qcList.slice(0, 500).map((q) => {
        const defText = q.defects.map((d) => `${d.code}(${d.qty})`).join(", ");
        if (type === "qa-oai") {
          return [
            q.inspectionDate,
            q.styleCode,
            q.patternName || q.styleCode,
            q.materialType || "Da",
            q.workHourSlot,
            UNIT_LABELS[q.unit || "TAM"],
            q.checkedQty,
            q.defectiveQty,
            q.colorMatchOk === false ? "Lệch màu" : "OK",
            q.usablePct != null ? `${q.usablePct}%` : "",
            defText,
          ];
        }
        if (type === "qa-hien") {
          return [
            q.inspectionDate,
            q.styleCode,
            q.patternName || q.styleCode,
            q.workHourSlot,
            UNIT_LABELS[q.unit || "DOI"],
            q.checkedQty,
            q.defectiveQty,
            defText,
          ];
        }
        if (type === "qa-diep" || type === "qa-thoa") {
          return [
            q.inspectionDate,
            q.processStageText || q.subTask || "",
            q.styleCode,
            q.patternName || q.styleCode,
            q.workHourSlot,
            UNIT_LABELS[q.unit || "DOI"],
            q.checkedQty,
            q.defectiveQty,
            defText,
          ];
        }
        return [
          q.inspectionDate,
          q.zoneName || "",
          q.processStageText || q.subTask || "",
          q.styleCode,
          q.patternName || q.styleCode,
          q.workHourSlot,
          UNIT_LABELS[q.unit || "DOI"],
          q.checkedQty,
          q.passedQty,
          q.defectiveQty,
          `${q.rftPct}%`,
          defText,
          q.notes || "",
        ];
      });
    } else if (type === "claims") {
      const list = state.claims;
      const active = list.filter((c) => !c.isDismissed);
      const totalUsd = active.reduce((s, c) => s + c.amountUsd, 0).toFixed(2);
      infoCell.value = `Tổng Claim: ${list.length}  |  Đang xử lý/đền tiền: ${active.length} (${totalUsd} USD)  |  Dismissed (miễn phạt): ${list.length - active.length}`;
      dataRows = list.map((c) => [
        c.claimNo,
        c.tbsNo || "",
        c.claimYear,
        c.shipToCountry || "",
        c.sapNo || c.poNumber,
        c.styleCode,
        c.sku || "",
        c.customerName,
        c.lotQty || 0,
        c.claimQty || 0,
        c.sewingLine || "",
        c.lastingLine || "",
        c.amountUsd,
        Math.round(c.amountUsd * state.exchangeRateVnd),
        c.defectSummary,
        c.status,
        c.isDismissed ? "Dismissed" : "Không",
      ]);
    } else {
      // LAB live reports
      const labAll = [...state.labTests].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const scopeMap: Record<string, string> = {
        "lab-tan": "Thái Thị Tân",
        "lab-hieu": "Bùi Văn Hiệu",
        "lab-long": "Phạm Hoàng Phi Long",
        "lab-uyen": "Lý Nguyễn Phương Uyên",
        "lab-ha": "Nguyễn Thị Thu Hà",
      };
      const filtered =
        type === "lab-all" || type === "lab-unified"
          ? labAll
          : type === "lab-prop65"
          ? labAll.filter((t) => t.poNumber === "PROP65" || (t.taskCategory === "PROP65_32" && t.poNumber !== "RSL"))
          : type === "lab-rsl"
          ? labAll.filter((t) => t.poNumber === "RSL")
          : type === "lab-spec"
          ? labAll.filter((t) => t.taskCategory === "SPEC_REVIEW" || t.specTestType)
          : labAll.filter((t) => {
              const nm = scopeMap[type];
              if (!nm) return true;
              return (
                t.testerName === nm ||
                t.cutByName === nm ||
                t.testedByName === nm ||
                t.resultByName === nm
              );
            });
      const passCnt = filtered.filter((t) => t.result === "PASS").length;
      const failCnt = filtered.filter((t) => t.result === "FAIL").length;
      const pendCnt = filtered.filter((t) => t.result === "PENDING").length;
      infoCell.value = `Tổng bản ghi: ${filtered.length}  |  PASS: ${passCnt}  |  FAIL: ${failCnt}  |  Chờ xử lý / KQ: ${pendCnt}`;

      dataRows = filtered.map((t) => {
        const stageTxt = t.testStage === "RETEST" || (t.retestRound || 1) > 1 ? "Retest" : "Test lần đầu";
        const wfTxt = LAB_WORKFLOW_LABELS[t.workflowStage || "COMPLETED"];
        if (type === "lab-spec") {
          return [
            t.brand || "",
            t.developmentTeam || "",
            t.materialName || "",
            t.colorway,
            t.vendor || "",
            t.application || "",
            t.materialType || "",
            t.submissionNo || "",
            t.conditionSummary,
            t.season || "",
            t.requestedLevel || "",
          ];
        }
        if (type === "lab-prop65") {
          return [t.styleCode, t.collectionName || t.materialName || "", t.result === "PENDING" ? "WAITING" : t.result];
        }
        if (type === "lab-rsl") {
          return [t.styleCode, t.collectionName || t.materialName || "", t.result === "PENDING" ? "WAITING" : t.result, t.finishedDate || t.testDate];
        }
        if (type === "lab-tan") {
          return [t.materialName || "", t.colorway || "", t.vendor || "", t.application || "", t.materialType || "", t.cutDate || t.testDate];
        }
        if (type === "lab-hieu") {
          return [t.testedDate || t.testDate, t.brand || "", t.styleCode, t.materialName || "", t.skuCount || 1, t.cutByName || "", wfTxt, t.conditionSummary];
        }
        if (type === "lab-long") {
          return [t.testDate, t.submissionNo || "", t.styleCode, t.brand || "", t.collectionName || t.materialName || "", stageTxt, t.retestRound || 1, t.cdResult || "N/A", t.pbResult || "N/A", t.result, t.failureCode || "", t.actualValue || "", t.testedByName || "", t.finishedDate || ""];
        }
        if (type === "lab-uyen") {
          return [t.testDate, t.submissionNo || t.styleCode, t.brand || "", t.materialName || "", t.outsoleCode || "", stageTxt, t.retestRound || 1, t.result, t.slipResult || "N/A", t.failureCode || "", t.actualValue || "", t.testedByName || "", t.conditionSummary];
        }
        if (type === "lab-ha") {
          return [t.testDate, t.styleCode, t.poNumber, t.moldCode || "", t.soleType || "", t.materialName || "", stageTxt, t.retestRound || 1, t.result, t.failureCode || "", t.actualValue || "", t.attachmentName || "", t.conditionSummary];
        }
        return [t.reportNo, t.testDate, t.facility === "LAB_32" ? "Lab 3.2" : "Lab 3.1", wfTxt, t.brand || "", t.styleCode, t.materialName || "", stageTxt, t.retestRound || 1, t.result, t.failureCode || "", t.testerName, t.cutByName || "", t.testedByName || "", t.resultByName || ""];
      });
    }

    dataRows.forEach((rowVals, i) => {
      const r = ws.addRow(rowVals);
      r.height = 20;
      const zebra = i % 2 === 1 ? "FFF8FAFC" : "FFFFFFFF";
      r.eachCell((cell) => {
        cell.font = { name: "Arial", size: 9.5, color: { argb: "FF0F172A" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: zebra } };
        cell.alignment = { vertical: "middle", wrapText: true };
        cell.border = THIN_BORDER;
        if (typeof cell.value === "string") styleResultCell(cell, cell.value);
      });
    });
  }

  ws.views = [{ state: "frozen", ySplit: 4 }];
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: lastCol } };
  ws.columns = def.headers.map((h) => ({ width: Math.min(34, Math.max(13, h.length + 4)) }));

  // Sheet 2: Guide & Reference Defect Codes
  const wsRef = wb.addWorksheet("Hướng dẫn & Mã lỗi");
  wsRef.mergeCells("A1:D1");
  const rTitle = wsRef.getCell("A1");
  rTitle.value = `HƯỚNG DẪN NHẬP LIỆU & BẢNG MÃ LỖI — ${def.title}`;
  rTitle.font = { name: "Arial", bold: true, size: 12, color: { argb: "FFFFFFFF" } };
  rTitle.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF008744" } };
  rTitle.alignment = { horizontal: "center", vertical: "middle" };
  wsRef.getRow(1).height = 26;

  wsRef.addRow([]);
  const gHead = wsRef.addRow(["#", "Quy định / Hướng dẫn bắt buộc"]);
  gHead.eachCell((c) => {
    c.font = { name: "Arial", bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEA580C" } };
    c.border = THIN_BORDER;
  });
  def.guideNotes.forEach((n, idx) => {
    const row = wsRef.addRow([idx + 1, n]);
    row.eachCell((c) => {
      c.font = { name: "Arial", size: 9.5 };
      c.border = THIN_BORDER;
    });
  });

  if (def.defectCategoryFilter && def.defectCategoryFilter.length > 0) {
    wsRef.addRow([]);
    const dHead = wsRef.addRow(["Chọn nhanh (Dropdown)", "Mã lỗi", "Tên lỗi", "Mức độ", "Nhóm"]);
    dHead.eachCell((c) => {
      c.font = { name: "Arial", bold: true, size: 10, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF065F46" } };
      c.border = THIN_BORDER;
    });
    const list = state.defectCodes.filter((d) => def.defectCategoryFilter!.includes(d.categoryId));
    const listStartRow = wsRef.rowCount + 1;
    for (const d of list) {
      const cat = state.defectCategories.find((c) => c.id === d.categoryId)?.name || "";
      const row = wsRef.addRow([`${d.code} — ${d.name}`, d.code, d.name, d.defaultSeverity, cat]);
      row.eachCell((c) => {
        c.font = { name: "Arial", size: 9.5 };
        c.border = THIN_BORDER;
      });
    }
    // Always append "KHÁC — Lỗi khác (tự ghi)" to ALL QA dropdown templates!
    const otherRow = wsRef.addRow(["KHÁC — Lỗi khác (tự ghi)", "KHÁC", "Lỗi khác (có thể gõ trực tiếp mô tả vào ô Mã lỗi)", "MAJOR", "Khác"]);
    otherRow.eachCell((c) => {
      c.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FFC2410C" } };
      c.border = THIN_BORDER;
    });
    const listEndRow = wsRef.rowCount;
    // Link Excel Data Validation dropdown directly to Sheet 2 range (zero 255-char limit!)
    // showErrorMessage: false allows typing custom defect text straight into the cell.
    if (mode === "template" && def.defectCol && listEndRow >= listStartRow) {
      const rangeFormula = `'Hướng dẫn & Mã lỗi'!$A$${listStartRow}:$A$${listEndRow}`;
      const firstDataRow = 5 + def.sampleRows.length;
      const lastDataRow = firstDataRow + 149;
      for (let r = firstDataRow; r <= lastDataRow; r++) {
        ws.getRow(r).getCell(def.defectCol).dataValidation = {
          type: "list",
          allowBlank: true,
          showErrorMessage: false,
          formulae: [rangeFormula],
        };
      }
    }
  }

  if (def.includeLabFailures) {
    wsRef.addRow([]);
    const lHead = wsRef.addRow(["STT", "Mã lỗi LAB (WTM/ST/WH)", "Mô tả chi tiết"]);
    lHead.eachCell((c) => {
      c.font = { name: "Arial", bold: true, size: 10, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF065F46" } };
      c.border = THIN_BORDER;
    });
    LAB_FAILURE_CODES.forEach((fc, idx) => {
      const row = wsRef.addRow([idx + 1, fc.code, fc.name]);
      row.eachCell((c) => {
        c.font = { name: "Arial", size: 9.5 };
        c.border = THIN_BORDER;
      });
    });
  }
  wsRef.columns = [{ width: 14 }, { width: 46 }, { width: 32 }, { width: 28 }];

  const actor = toActorSnapshot(session);
  const outName = mode === "report" ? def.reportFilename : def.filename;
  appendAuditLog(state, {
    entityType: "EXPORT",
    entityId: `${mode}_${type}`,
    action: "EXPORT",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    reason: `Tải ${mode === "report" ? "báo cáo thực tế" : "mẫu Tracking"}: ${outName}`,
  });
  persistStore(state);

  const buffer = await wb.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${outName}"`,
    },
  });
}
