import bcrypt from "bcryptjs";
import type {
  AuditLogEntry,
  CapItem,
  CfaInspection,
  ChainAuditRating,
  DefectCategory,
  DefectCode,
  LabFacilityCode,
  LabTestRecord,
  LabTestType,
  Line,
  QcInspection,
  QualityClaim,
  RecycleRecord,
  SmartAlert,
  Stage,
  StyleCriticalPoint,
  UserRecord,
  VendorQualityReport,
  Workshop,
} from "@/types/qms";
import { WORK_HOUR_SLOTS } from "@/types/qms";
import { calculateAqlPlan, evaluateCfaResult } from "@/lib/aql-calculator";

export interface ChainKpiConfig {
  blockRateSewingInputTarget: number;
  blockRateLastingTarget: number;
  ovCustomerScore: number;
  ovTarget: number;
  nqcCount: number;
  auditRatings: ChainAuditRating[];
}

export interface QmsDatabaseState {
  version: number;
  exchangeRateVnd: number;
  chainKpis: ChainKpiConfig;
  users: UserRecord[];
  workshops: Workshop[];
  lines: Line[];
  stages: Stage[];
  defectCategories: DefectCategory[];
  defectCodes: DefectCode[];
  criticalPoints: StyleCriticalPoint[];
  qcInspections: QcInspection[];
  cfaInspections: CfaInspection[];
  claims: QualityClaim[];
  capItems: CapItem[];
  recycleRecords: RecycleRecord[];
  labTests: LabTestRecord[];
  smartAlerts: SmartAlert[];
  auditLogs: AuditLogEntry[];
  defaultPasswordEnc?: string;
  defaultPasswordUpdatedAt?: string | null;
  deletedUserIds?: string[];
  vendorQuality?: VendorQualityReport;
}

function ymdOffset(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000).toISOString().slice(0, 10);
}

function isoWeekNumber(dateStr: string): number {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createSeedState(): QmsDatabaseState {
  const demoPassHash = bcrypt.hashSync("Tbs@2026", 10);
  const nowIso = new Date().toISOString();

  // 6 Workshops aligned strictly with HQ Sample Center (Trụ sở chính — Trung tâm Giày Mẫu)
  // KPI Targets extracted directly from "CÓ ĐẦY ĐỦ MÃ LỖI VÀ KPI LỖI.xlsx" -> sheet "KPI - Chất Lượng "
  const workshops: Workshop[] = [
    { id: "ws-input", code: "INPUT", name: "Đầu vào (Vật tư & PL)", sortOrder: 1, defectTargetPct: 2, rftTargetPct: 98, rftWarningPct: 96, ownerNames: "Trần Thanh Oai, Hà Thị Hiền, Vũ Thị Điệp", isActive: true },
    { id: "ws-cut", code: "CUT", name: "Cắt (Chặt + Lạng)", sortOrder: 2, defectTargetPct: 2, rftTargetPct: 98, rftWarningPct: 96, ownerNames: "Vũ Thị Điệp", isActive: true },
    { id: "ws-print", code: "PRINT", name: "In / Ép", sortOrder: 3, defectTargetPct: 2, rftTargetPct: 98, rftWarningPct: 96, ownerNames: "Vũ Thị Điệp", isActive: true },
    { id: "ws-stitch", code: "STITCH", name: "May (3 Tổ)", sortOrder: 4, defectTargetPct: 5, rftTargetPct: 95, rftWarningPct: 93, ownerNames: "Trần Kim Thoa", isActive: true },
    { id: "ws-sole", code: "SOLE", name: "Đế (Bonding)", sortOrder: 5, defectTargetPct: 2, rftTargetPct: 98, rftWarningPct: 96, ownerNames: "Đội QA & LAB Bonding", isActive: true },
    { id: "ws-last", code: "LAST", name: "Gò (1 Tổ + CFA)", sortOrder: 6, defectTargetPct: 5, rftTargetPct: 95, rftWarningPct: 93, ownerNames: "Trần Kim Thoa", isActive: true },
  ];

  // Lean Sample Center structure: 3 Sewing Teams, 1 Lasting Team, 1 Print-Press Team, Input/Cut/Sole
  const lines: Line[] = [
    { id: "ln-in-1", workshopId: "ws-input", code: "IN-VT", name: "Kho Vật tư & Phụ liệu", isActive: true },
    { id: "ln-cut-1", workshopId: "ws-cut", code: "CUT-CD", name: "Tổ Chặt - Lạng - Cán dán", isActive: true },
    { id: "ln-pr-1", workshopId: "ws-print", code: "PR-01", name: "Tổ In - Ép", isActive: true },
    { id: "ln-st-1", workshopId: "ws-stitch", code: "MAY-1", name: "Tổ May 1", isActive: true },
    { id: "ln-st-2", workshopId: "ws-stitch", code: "MAY-2", name: "Tổ May 2", isActive: true },
    { id: "ln-st-3", workshopId: "ws-stitch", code: "MAY-3", name: "Tổ May 3", isActive: true },
    { id: "ln-so-1", workshopId: "ws-sole", code: "DE-01", name: "Tổ Chuẩn bị Đế & Bonding", isActive: true },
    { id: "ln-la-1", workshopId: "ws-last", code: "GO-1", name: "Tổ Gò 1 (Kiêm CFA)", isActive: true },
  ];

  const stages: Stage[] = [
    { id: "sg-in-1", workshopId: "ws-input", code: "IN-01", name: "So màu Swatch & Vật tư", sortOrder: 1, isActive: true },
    { id: "sg-in-2", workshopId: "ws-input", code: "IN-02", name: "Kiểm phụ liệu may / tem / khoen", sortOrder: 2, isActive: true },
    { id: "sg-cut-1", workshopId: "ws-cut", code: "CT-01", name: "Chặt / Cắt Laser", sortOrder: 1, isActive: true },
    { id: "sg-cut-2", workshopId: "ws-cut", code: "CT-02", name: "Lạng mép & Cán dán bạt/pho", sortOrder: 2, isActive: true },
    { id: "sg-pr-1", workshopId: "ws-print", code: "PR-01", name: "In lụa / Sơn logo", sortOrder: 1, isActive: true },
    { id: "sg-pr-2", workshopId: "ws-print", code: "PR-02", name: "Ép nhiệt / Ép Nosew", sortOrder: 2, isActive: true },
    { id: "sg-st-1", workshopId: "ws-stitch", code: "ST-01", name: "May lót & May mũ", sortOrder: 1, isActive: true },
    { id: "sg-st-2", workshopId: "ws-stitch", code: "ST-02", name: "Gắn ôzê / logo / tem nhãn", sortOrder: 2, isActive: true },
    { id: "sg-st-3", workshopId: "ws-stitch", code: "ST-03", name: "Kiểm bán thành phẩm mũ", sortOrder: 3, isActive: true },
    { id: "sg-so-1", workshopId: "ws-sole", code: "SO-01", name: "Mài / Quét nước xử lý 258H", sortOrder: 1, isActive: true },
    { id: "sg-so-2", workshopId: "ws-sole", code: "SO-02", name: "Quét keo / UV / Ép đế", sortOrder: 2, isActive: true },
    { id: "sg-la-1", workshopId: "ws-last", code: "LA-01", name: "May Strobel & Định hình gót", sortOrder: 1, isActive: true },
    { id: "sg-la-2", workshopId: "ws-last", code: "LA-02", name: "Gò mũi / Gò gót / Dán đế", sortOrder: 2, isActive: true },
    { id: "sg-la-3", workshopId: "ws-last", code: "LA-03", name: "Vệ sinh / Hoàn thiện & Đóng gói", sortOrder: 3, isActive: true },
  ];

  // Defect categories matching Excel sheets 1:1 (including Hiền CFM E01–E09 from TBS-QA)
  const defectCategories: DefectCategory[] = [
    { id: "cat-input", code: "V", name: "Đầu vào — Vật tư & PL (V01–V20)", sortOrder: 1 },
    { id: "cat-cfm", code: "E", name: "Giày CFM — Hiền (E01–E09)", sortOrder: 2 },
    { id: "cat-cut", code: "C", name: "Cắt + Lạng + Cán (C01–C20)", sortOrder: 3 },
    { id: "cat-print", code: "I", name: "In - Ép - Thêu (I01–I21)", sortOrder: 4 },
    { id: "cat-stitch", code: "M", name: "May (M01–M29)", sortOrder: 5 },
    { id: "cat-sole", code: "D", name: "Đế & Bonding (D01–D16)", sortOrder: 6 },
    { id: "cat-last", code: "G", name: "Gò & Hoàn thiện (G01–G26)", sortOrder: 7 },
  ];

  // Exact defect codes imported from all Excel files including "TBS-QA/MÃ LỖI KIỂM GIÀY CFM CỦA HIỀN.xlsx"
  const defectCodes: DefectCode[] = [
    // E01 - E09 (Official CFM defect codes of Hà Thị Hiền)
    { id: "e01", categoryId: "cat-cfm", code: "E01", name: "Ghi lộn chi tiết", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "e02", categoryId: "cat-cfm", code: "E02", name: "Thiếu mộc", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "e03", categoryId: "cat-cfm", code: "E03", name: "Ghi sai chi tiết", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "e04", categoryId: "cat-cfm", code: "E04", name: "Thiếu chỉ", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "e05", categoryId: "cat-cfm", code: "E05", name: "Sai vật tư (VT)", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "e06", categoryId: "cat-cfm", code: "E06", name: "Dán sai vật tư", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "e07", categoryId: "cat-cfm", code: "E07", name: "Khác màu", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "e08", categoryId: "cat-cfm", code: "E08", name: "Sai màu đế", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "e09", categoryId: "cat-cfm", code: "E09", name: "Khác màu đế", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-input"], isActive: true },

    // V01 - V20 (Vật tư & phụ liệu may / đầu vào)
    { id: "v01", categoryId: "cat-input", code: "V01", name: "Vật tư khác màu giày mẫu", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "v02", categoryId: "cat-input", code: "V02", name: "Vật tư không đúng chủng loại", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "v03", categoryId: "cat-input", code: "V03", name: "Độ dày vật tư không đúng kích thước", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "v04", categoryId: "cat-input", code: "V04", name: "Vật tư bị nhăn", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "v05", categoryId: "cat-input", code: "V05", name: "Vật tư bị thẹo, rỗ, đốm", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "v06", categoryId: "cat-input", code: "V06", name: "Vật tư bị mốc", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "v07", categoryId: "cat-input", code: "V07", name: "Vật tư bồi dán độ bám dính không đạt", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "v08", categoryId: "cat-input", code: "V08", name: "Tem sai tháng, thiếu thông tin", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "v09", categoryId: "cat-input", code: "V09", name: "Tem bị lem, nhòe, không có đường may", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "v10", categoryId: "cat-input", code: "V10", name: "Dây viền, dây webbing không đúng kích cỡ", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "v11", categoryId: "cat-input", code: "V11", name: "Dây viền, dây webbing khác màu, sai loại vật tư", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "v12", categoryId: "cat-input", code: "V12", name: "Khoen ôzê khác màu", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "v13", categoryId: "cat-input", code: "V13", name: "Khoen ôzê không đúng kích cỡ", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "v14", categoryId: "cat-input", code: "V14", name: "Chỉ may không đúng màu, không đúng mẫu", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "v15", categoryId: "cat-input", code: "V15", name: "Chỉ may không đúng NCU", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "v16", categoryId: "cat-input", code: "V16", name: "Kim không đúng NCU", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "v17", categoryId: "cat-input", code: "V17", name: "Lỗi vật tư khác", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "v18", categoryId: "cat-input", code: "V18", name: "Bán thành phẩm / mũ đầu vào ngược chi tiết, lẻ chân", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "v19", categoryId: "cat-input", code: "V19", name: "Mũ / vật tư đầu vào dính keo, dơ bẩn, trầy xước", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-input"], isActive: true },
    { id: "v20", categoryId: "cat-input", code: "V20", name: "Lỗi đầu vào khác (ghi rõ mô tả ở ghi chú)", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-input"], isActive: true },

    // C01 - C20 (Cắt + Lạng + Cán)
    { id: "c01", categoryId: "cat-cut", code: "C01", name: "Cắt vật tư khác màu / đôi", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-cut"], isActive: true },
    { id: "c02", categoryId: "cat-cut", code: "C02", name: "Cắt sai chủng loại, khác sớ, sai độ dày", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-cut"], isActive: true },
    { id: "c03", categoryId: "cat-cut", code: "C03", name: "Cắt vật tư không đúng số lớp", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-cut"], isActive: true },
    { id: "c04", categoryId: "cat-cut", code: "C04", name: "Cắt vật tư không đúng hướng", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-cut"], isActive: true },
    { id: "c05", categoryId: "cat-cut", code: "C05", name: "Cắt vật tư bị biến dạng, lẹm", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-cut"], isActive: true },
    { id: "c06", categoryId: "cat-cut", code: "C06", name: "Dao chặt biến dạng", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-cut"], isActive: true },
    { id: "c07", categoryId: "cat-cut", code: "C07", name: "Sử dụng dao chặt lộn size, lộn mã", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-cut"], isActive: true },
    { id: "c08", categoryId: "cat-cut", code: "C08", name: "Sử dụng thớt không đúng quy định", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-cut"], isActive: true },
    { id: "c09", categoryId: "cat-cut", code: "C09", name: "Lạng chi tiết sai QTCN, lẹm, rách, mất góc", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-cut"], isActive: true },
    { id: "c10", categoryId: "cat-cut", code: "C10", name: "Cán bạt chịu lực sai QTCN, méo lệch", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-cut"], isActive: true },
    { id: "c11", categoryId: "cat-cut", code: "C11", name: "Cán pho mũi bong tróc, méo, lệch tâm định vị", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-cut"], isActive: true },
    { id: "c12", categoryId: "cat-cut", code: "C12", name: "Cán bạt không đúng size, đúng mã", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-cut"], isActive: true },
    { id: "c13", categoryId: "cat-cut", code: "C13", name: "Lỗi cắt/lạng khác", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-cut"], isActive: true },
    { id: "c14", categoryId: "cat-cut", code: "C14", name: "Lạng các chi tiết bị lạng mất gốc", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-cut"], isActive: true },
    { id: "c15", categoryId: "cat-cut", code: "C15", name: "Cán bạc chịu lực méo lệch", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-cut"], isActive: true },
    { id: "c16", categoryId: "cat-cut", code: "C16", name: "Cán bạc không đúng size", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-cut"], isActive: true },
    { id: "c17", categoryId: "cat-cut", code: "C17", name: "Cán bạc không đúng mã", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-cut"], isActive: true },
    { id: "c18", categoryId: "cat-cut", code: "C18", name: "Cắt vật tư bị biến dạng sau chặt", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-cut"], isActive: true },
    { id: "c19", categoryId: "cat-cut", code: "C19", name: "Dao chặt trượt / nở dao, chặt pho gót lẹm", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-cut"], isActive: true },
    { id: "c20", categoryId: "cat-cut", code: "C20", name: "Lỗi cắt / lạng / cán khác (ghi rõ ở ghi chú)", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-cut"], isActive: true },

    // I01 - I21 (In-Ép-Thêu)
    { id: "i01", categoryId: "cat-print", code: "I01", name: "Khác màu giày mẫu", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-print"], isActive: true },
    { id: "i02", categoryId: "cat-print", code: "I02", name: "In không đúng quy trình", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-print"], isActive: true },
    { id: "i03", categoryId: "cat-print", code: "I03", name: "Vệ sinh dơ, dính keo", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-print"], isActive: true },
    { id: "i04", categoryId: "cat-print", code: "I04", name: "In bị lệch", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-print"], isActive: true },
    { id: "i05", categoryId: "cat-print", code: "I05", name: "In bị lem", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-print"], isActive: true },
    { id: "i06", categoryId: "cat-print", code: "I06", name: "In bị bong, tróc", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-print"], isActive: true },
    { id: "i07", categoryId: "cat-print", code: "I07", name: "In bị rổ", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-print"], isActive: true },
    { id: "i08", categoryId: "cat-print", code: "I08", name: "In biên không đều - lớn nhỏ", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-print"], isActive: true },
    { id: "i09", categoryId: "cat-print", code: "I09", name: "In thiếu mực / sơn", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-print"], isActive: true },
    { id: "i10", categoryId: "cat-print", code: "I10", name: "In mực / sơn đậm - lợt", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-print"], isActive: true },
    { id: "i11", categoryId: "cat-print", code: "I11", name: "Ép không đúng tiêu chuẩn", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-print"], isActive: true },
    { id: "i12", categoryId: "cat-print", code: "I12", name: "Ép bị hư", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-print"], isActive: true },
    { id: "i13", categoryId: "cat-print", code: "I13", name: "Ép bị lệch", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-print"], isActive: true },
    { id: "i14", categoryId: "cat-print", code: "I14", name: "Ép bị bong tróc", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-print"], isActive: true },
    { id: "i15", categoryId: "cat-print", code: "I15", name: "Ép biên không đều - lớn nhỏ", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-print"], isActive: true },
    { id: "i16", categoryId: "cat-print", code: "I16", name: "Ép nhiệt độ không đúng", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-print"], isActive: true },
    { id: "i17", categoryId: "cat-print", code: "I17", name: "Ép bị cháy", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-print"], isActive: true },
    { id: "i18", categoryId: "cat-print", code: "I18", name: "Lỗi in-ép khác", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-print"], isActive: true },
    { id: "i19", categoryId: "cat-print", code: "I19", name: "Thêu sai màu, bung chỉ, lệch vị trí thêu", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-print"], isActive: true },
    { id: "i20", categoryId: "cat-print", code: "I20", name: "Phồng dộp / hở biên ép Nosew", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-print"], isActive: true },
    { id: "i21", categoryId: "cat-print", code: "I21", name: "Lỗi In / Ép / Thêu khác (ghi rõ ở ghi chú)", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-print"], isActive: true },

    // M01 - M29 (May — matched exact severity colors from KPI Excel + full M22-M27)
    { id: "m01", categoryId: "cat-stitch", code: "M01", name: "Khác màu giày mẫu / Đồng đôi khác màu", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m02", categoryId: "cat-stitch", code: "M02", name: "May cự ly biên không đều, sụp mí, bỏ mũi", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m03", categoryId: "cat-stitch", code: "M03", name: "Dập, gấp biên không đều", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m04", categoryId: "cat-stitch", code: "M04", name: "Khoảng cách lắp ráp không đều / Eo trong-ngoài lệch", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m05", categoryId: "cat-stitch", code: "M05", name: "Chỉ dư, xén dơ", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m06", categoryId: "cat-stitch", code: "M06", name: "Đứt chỉ, bung chỉ, lỏng chỉ / thiếu đường may", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m07", categoryId: "cat-stitch", code: "M07", name: "Tem nhãn sai hệ size, bong tróc, sai code", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m08", categoryId: "cat-stitch", code: "M08", name: "Vệ sinh dơ, dính keo, xì keo, lem keo", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m09", categoryId: "cat-stitch", code: "M09", name: "Lưỡi gà dài ngắn + méo lệch", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m10", categoryId: "cat-stitch", code: "M10", name: "Méo mũi / May chóp mũi lệch tâm, ép bung pho mũi", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m11", categoryId: "cat-stitch", code: "M11", name: "May vòng sân mũi không cân xứng, lệch tâm", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m12", categoryId: "cat-stitch", code: "M12", name: "Méo gót, cong cây gót, cao thấp đỉnh gót", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m13", categoryId: "cat-stitch", code: "M13", name: "Đệm vòng cổ không đều, nhăn vòng cổ", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m14", categoryId: "cat-stitch", code: "M14", name: "Nhăn, đùn mũ giày, nhăn lót", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m15", categoryId: "cat-stitch", code: "M15", name: "Mũ giày bị trầy, xước / lỗi vật tư", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m16", categoryId: "cat-stitch", code: "M16", name: "Dây webbing bị bung, hư / lỗi vật tư", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m17", categoryId: "cat-stitch", code: "M17", name: "Dây quai bị hư, bong tróc", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m18", categoryId: "cat-stitch", code: "M18", name: "Ôzê lệch, lỏng, bung, nứt, thiếu long đền", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m19", categoryId: "cat-stitch", code: "M19", name: "Logo trang trí khác màu, bong tróc, sai kích cỡ", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m20", categoryId: "cat-stitch", code: "M20", name: "Ép méo lệch, ép bong tróc", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m21", categoryId: "cat-stitch", code: "M21", name: "Lỗi may khác", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m22", categoryId: "cat-stitch", code: "M22", name: "Ôdê bị lệch, lỗ ôdê không đều", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m23", categoryId: "cat-stitch", code: "M23", name: "Bung nút ôdê, lỏng nút ôdê", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m24", categoryId: "cat-stitch", code: "M24", name: "May tem nhãn sai tem / nhầm code", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m25", categoryId: "cat-stitch", code: "M25", name: "Ép méo lệch, bong tróc, phồng dộp", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m26", categoryId: "cat-stitch", code: "M26", name: "Sai logo", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m27", categoryId: "cat-stitch", code: "M27", name: "Lót nhăn đùn / dán hụt lót, tách lớp", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m28", categoryId: "cat-stitch", code: "M28", name: "Đỉnh gót cao thấp", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },
    { id: "m29", categoryId: "cat-stitch", code: "M29", name: "Lỗi may khác (ghi rõ ở ghi chú)", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-stitch"], isActive: true },

    // D01 - D16 (Đế & Bonding)
    { id: "d01", categoryId: "cat-sole", code: "D01", name: "Hở keo (Bonding gap)", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-sole"], isActive: true },
    { id: "d02", categoryId: "cat-sole", code: "D02", name: "Sót Ép & Sót chiếu UV", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-sole"], isActive: true },
    { id: "d03", categoryId: "cat-sole", code: "D03", name: "Sót quét nước xử lý 258H", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-sole"], isActive: true },
    { id: "d04", categoryId: "cat-sole", code: "D04", name: "Sót xử lý đế cao su", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-sole"], isActive: true },
    { id: "d05", categoryId: "cat-sole", code: "D05", name: "Quét keo bị đọng keo hoặc sót keo", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-sole"], isActive: true },
    { id: "d06", categoryId: "cat-sole", code: "D06", name: "Dán đế cong vênh", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-sole"], isActive: true },
    { id: "d07", categoryId: "cat-sole", code: "D07", name: "Đế khác mẫu CFM", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-sole"], isActive: true },
    { id: "d08", categoryId: "cat-sole", code: "D08", name: "Đế bị dơ, vàng", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-sole"], isActive: true },
    { id: "d09", categoryId: "cat-sole", code: "D09", name: "Đế bị hư", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-sole"], isActive: true },
    { id: "d10", categoryId: "cat-sole", code: "D10", name: "Đế khác màu", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-sole"], isActive: true },
    { id: "d11", categoryId: "cat-sole", code: "D11", name: "Lem keo, vệ sinh đế", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-sole"], isActive: true },
    { id: "d12", categoryId: "cat-sole", code: "D12", name: "Lỗi đế khác", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-sole"], isActive: true },
    { id: "d13", categoryId: "cat-sole", code: "D13", name: "Tách keo đế - mũ (Bonding Fail LAB)", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-sole"], isActive: true },
    { id: "d14", categoryId: "cat-sole", code: "D14", name: "Mài đế sót / lẹm đường mài", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-sole"], isActive: true },
    { id: "d15", categoryId: "cat-sole", code: "D15", name: "Đế cao su bọt khí / nứt / biến dạng", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-sole"], isActive: true },
    { id: "d16", categoryId: "cat-sole", code: "D16", name: "Lỗi đế / bonding khác (ghi rõ ở ghi chú)", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-sole"], isActive: true },

    // G01 - G26 (Gò — matched exact severity colors from KPI Excel + missing G codes)
    { id: "g01", categoryId: "cat-last", code: "G01", name: "Khác màu giày mẫu", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g02", categoryId: "cat-last", code: "G02", name: "May Strobel lệch định vị, sai bước chỉ, cữ ly biên", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g03", categoryId: "cat-last", code: "G03", name: "Định hình hụt lót gót", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g04", categoryId: "cat-last", code: "G04", name: "Lắp ráp chi tiết khoảng cách không đều", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g05", categoryId: "cat-last", code: "G05", name: "Khác màu mũ", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g06", categoryId: "cat-last", code: "G06", name: "Giày méo mũi", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g07", categoryId: "cat-last", code: "G07", name: "Giày méo gót, gò không đúng định vị", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g08", categoryId: "cat-last", code: "G08", name: "Cao thấp gót, mũi, eo", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g09", categoryId: "cat-last", code: "G09", name: "Nhăn, đùn mũ giày, nhăn lót", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g10", categoryId: "cat-last", code: "G10", name: "Bung ép Nosew", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g11", categoryId: "cat-last", code: "G11", name: "Đế lem sơn, bong tróc, khác màu", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g12", categoryId: "cat-last", code: "G12", name: "Lòi đường mài", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g13", categoryId: "cat-last", code: "G13", name: "Giày trầy xước", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g14", categoryId: "cat-last", code: "G14", name: "Giày vênh đế", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g15", categoryId: "cat-last", code: "G15", name: "Giày hở keo", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g16", categoryId: "cat-last", code: "G16", name: "Giày lem keo, lem nước xử lý", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g17", categoryId: "cat-last", code: "G17", name: "Đế dài ngắn, cuốn mép đế", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g18", categoryId: "cat-last", code: "G18", name: "Giày nhăn, nở đế", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g19", categoryId: "cat-last", code: "G19", name: "Vệ sinh mũ, đế dơ", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g20", categoryId: "cat-last", code: "G20", name: "Logo trang trí khác màu, bong tróc, méo lệch", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g21", categoryId: "cat-last", code: "G21", name: "Giày lộn size, không đồng đôi", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g22", categoryId: "cat-last", code: "G22", name: "Lỗi gò khác", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g23", categoryId: "cat-last", code: "G23", name: "Nhăn đùn lót", defaultSeverity: "MAJOR", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g24", categoryId: "cat-last", code: "G24", name: "Gò gót không đúng định vị phom", defaultSeverity: "CRITICAL", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g25", categoryId: "cat-last", code: "G25", name: "Lem nước xử lý đế", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-last"], isActive: true },
    { id: "g26", categoryId: "cat-last", code: "G26", name: "Lỗi gò / hoàn thiện khác (ghi rõ ở ghi chú)", defaultSeverity: "MINOR", applicableWorkshopIds: ["ws-last"], isActive: true },
  ];

  // ALL 15 REAL ACCOUNTS aligned 1:1 with "NHIỆM VỤ CÔNG VIỆC.txt" & real MSNVs from "TBS-QA/danh sách nhân sự qlcl.xlsx"
  const users: UserRecord[] = [
    {
      id: "u-admin",
      employeeCode: "102611015",
      fullName: "Ngô Kim Thành",
      title: "Quản lý Hệ thống (Admin · RSL) · Toàn quyền & Log chi tiết",
      email: "admin@tbsgroup.vn",
      passwordHash: demoPassHash,
      role: "ADMIN",
      taskScope: "ADMIN_ALL",
      workshopIds: [],
      canCfa: true,
      labAccess: true,
      avatarUrl: "/images/admin-profile.jpg",
      isActive: true,
      lastLoginAt: nowIso,
      createdAt: "2026-01-05T08:00:00Z",
    },
    {
      id: "u-pgd",
      employeeCode: "109307016",
      fullName: "Nguyễn Thị Tâm",
      title: "PGĐ QLCL WWW — Toàn quyền Xem",
      email: "tam.nt@tbsgroup.vn",
      passwordHash: demoPassHash,
      role: "DIRECTOR",
      taskScope: "DIRECTOR_VIEW",
      workshopIds: [],
      canCfa: true,
      labAccess: true,
      avatarUrl: "/images/deputy-director-white.jpg",
      isActive: true,
      lastLoginAt: nowIso,
      createdAt: "2026-01-05T08:00:00Z",
    },
    {
      id: "u-bao",
      employeeCode: "102503035",
      fullName: "Trần Hoài Bảo",
      title: "Claims Khách hàng & Quản lý / Nhắc nhở QA (Oai · Điệp · Hiền)",
      email: "bao.th@tbsgroup.vn",
      passwordHash: demoPassHash,
      role: "CLAIMS_MANAGER",
      taskScope: "CLAIMS_AND_INPUT_REVIEW",
      workshopIds: ["ws-input", "ws-cut", "ws-print"],
      canCfa: false,
      labAccess: false,
      isActive: true,
      createdAt: "2026-01-08T08:00:00Z",
    },
    {
      id: "u-diep",
      employeeCode: "100705002",
      fullName: "Vũ Thị Điệp",
      title: "QA Chi tiết theo mã giày: Chặt · In · Ép · Thêu",
      email: "diep.vt@tbsgroup.vn",
      passwordHash: demoPassHash,
      role: "QA",
      taskScope: "QA_DIEP_STOCK",
      workshopIds: ["ws-cut", "ws-print"],
      canCfa: false,
      labAccess: false,
      isActive: true,
      createdAt: "2026-01-12T08:00:00Z",
    },
    {
      id: "u-hien",
      employeeCode: "311310043",
      fullName: "Hà Thị Hiền",
      title: "QA Giày CFM (Conform) — Mã lỗi E01–E09",
      email: "hien.ht@tbsgroup.vn",
      passwordHash: demoPassHash,
      role: "QA",
      taskScope: "QA_HIEN_CFM",
      workshopIds: ["ws-input"],
      canCfa: false,
      labAccess: false,
      isActive: true,
      createdAt: "2026-01-12T08:00:00Z",
    },
    {
      id: "u-oai",
      employeeCode: "102610002",
      fullName: "Trần Thanh Oai",
      title: "QA Đầu vào: Vật tư Da / PU / Mesh (So màu · Cấp độ · % dùng được)",
      email: "oai.tt@tbsgroup.vn",
      passwordHash: demoPassHash,
      role: "QA",
      taskScope: "QA_OAI_MATERIAL",
      workshopIds: ["ws-input"],
      canCfa: false,
      labAccess: false,
      isActive: true,
      createdAt: "2026-01-12T08:00:00Z",
    },
    {
      id: "u-thoa",
      employeeCode: "109307017",
      fullName: "Trần Thị Kim Thoa",
      title: "QA Mẫu: May · Gò · Đế · Thành phẩm & CFA AQL",
      email: "thoa.tk@tbsgroup.vn",
      passwordHash: demoPassHash,
      role: "QA",
      taskScope: "QA_THOA_SAMPLE",
      workshopIds: ["ws-stitch", "ws-last", "ws-sole"],
      canCfa: true,
      labAccess: false,
      isActive: true,
      createdAt: "2026-01-15T08:00:00Z",
    },
    {
      id: "u-sourcing",
      employeeCode: "SRC-001",
      fullName: "Đội Sourcing (Chỉ xem)",
      title: "Khách Sourcing — Chỉ xem phiếu vật tư OK / Lỗi (Anh Oai)",
      email: "sourcing@tbsgroup.vn",
      passwordHash: demoPassHash,
      role: "SOURCING_VIEWER",
      taskScope: "SOURCING_OAI_VIEWER",
      workshopIds: ["ws-input"],
      canCfa: false,
      labAccess: false,
      isActive: true,
      createdAt: "2026-01-15T08:00:00Z",
    },
    {
      id: "u-vu",
      employeeCode: "102507015",
      fullName: "Lê Trường Vũ",
      title: "TP LAB Test WWW (Toàn quyền Xem & Quản lý LAB)",
      email: "vu.lt@tbsgroup.vn",
      passwordHash: demoPassHash,
      role: "LAB_MANAGER",
      taskScope: "LAB_MANAGER",
      workshopIds: [],
      canCfa: false,
      labAccess: true,
      isActive: true,
      createdAt: "2026-01-15T08:00:00Z",
    },
    {
      id: "u-tan",
      employeeCode: "101508009",
      fullName: "Thái Thị Tân",
      title: "LAB Test — Cắt liệu theo YC Hải & Hằng → Chuyển Hiệu test",
      email: "tan.tt@tbsgroup.vn",
      passwordHash: demoPassHash,
      role: "QA_LAB",
      taskScope: "LAB_TAN_CUT",
      workshopIds: [],
      labAccess: true,
      isActive: true,
      createdAt: "2026-01-16T08:00:00Z",
    },
    {
      id: "u-hai",
      employeeCode: "102012039",
      fullName: "Nguyễn Thị Hải",
      title: "LAB Test — Spec Merrell (Test Color / Test Complete / Dùng lại)",
      email: "hai.nt@tbsgroup.vn",
      passwordHash: demoPassHash,
      role: "QA_LAB",
      taskScope: "LAB_HAI_MERRELL",
      workshopIds: [],
      labAccess: true,
      isActive: true,
      createdAt: "2026-01-16T08:00:00Z",
    },
    {
      id: "u-hang",
      employeeCode: "111505114",
      fullName: "Lê Thị Thúy Hằng",
      title: "LAB Test — Spec CAT & Merrell (Test Color / Test Complete / Dùng lại)",
      email: "hang.ltt@tbsgroup.vn",
      passwordHash: demoPassHash,
      role: "QA_LAB",
      taskScope: "LAB_HANG_CAT_SAUCONY",
      workshopIds: [],
      labAccess: true,
      isActive: true,
      createdAt: "2026-01-16T08:00:00Z",
    },
    {
      id: "u-long",
      employeeCode: "102203004",
      fullName: "Phạm Hoàng Phi Long",
      title: "Safety Test — Prop 65 (Cd / Pb — 3.2, Retest)",
      email: "long.php@tbsgroup.vn",
      passwordHash: demoPassHash,
      role: "QA_LAB",
      taskScope: "LAB_LONG_PROP65",
      workshopIds: [],
      labAccess: true,
      isActive: true,
      createdAt: "2026-01-16T08:00:00Z",
    },
    {
      id: "u-uyen",
      employeeCode: "102102011",
      fullName: "Lý Nguyễn Phương Uyên",
      title: "LAB Test — 3.1 & Slip Test (Test trượt, Retest)",
      email: "uyen.lnp@tbsgroup.vn",
      passwordHash: demoPassHash,
      role: "QA_LAB",
      taskScope: "LAB_UYEN_31_SLIP",
      workshopIds: [],
      labAccess: true,
      isActive: true,
      createdAt: "2026-01-16T08:00:00Z",
    },
    {
      id: "u-hieu",
      employeeCode: "111506190",
      fullName: "Bùi Văn Hiệu",
      title: "LAB Test — Tiến hành test (cập nhật trạng thái, chưa nhập KQ)",
      email: "hieu.bv@tbsgroup.vn",
      passwordHash: demoPassHash,
      role: "QA_LAB",
      taskScope: "LAB_HIEU_SKU",
      workshopIds: [],
      labAccess: true,
      isActive: true,
      createdAt: "2026-01-16T08:00:00Z",
    },
    {
      id: "u-ha",
      employeeCode: "230304361",
      fullName: "Nguyễn Thị Thu Hà",
      title: "LAB Test — Compounds 3.1 & Đế nhập kho 3.4 (Retest)",
      email: "ha.ntt@tbsgroup.vn",
      passwordHash: demoPassHash,
      role: "QA_LAB",
      taskScope: "LAB_HA_COMPOUND_34",
      workshopIds: [],
      labAccess: true,
      isActive: true,
      createdAt: "2026-01-16T08:00:00Z",
    },
  ];

  // Official Chain KPIs from "CÓ ĐẦY ĐỦ MÃ LỖI VÀ KPI LỖI.xlsx"
  const chainKpis: ChainKpiConfig = {
    blockRateSewingInputTarget: 2.0,
    blockRateLastingTarget: 2.0,
    ovCustomerScore: 4.52,
    ovTarget: 4.5,
    nqcCount: 0,
    auditRatings: [
      { code: "HRP", name: "Audit HRP", target: "B", result: "Đang chờ", level: "NA" },
      { code: "DPR", name: "Audit DPR", target: "A", result: "A", level: "A" },
      { code: "QGRID", name: "Quality Grid New", target: "B", result: "C", level: "C", note: "Cần nâng từ C lên B" },
      { code: "ENV", name: "Environment", target: "C", result: "C (Đạt)", level: "C" },
      { code: "LAB", name: "LAB Accreditation", target: "GREEN", result: "GREEN", level: "A" },
      { code: "WH", name: "Hệ thống Kho", target: "B", result: "B", level: "B" },
    ],
  };

  const criticalPoints: StyleCriticalPoint[] = [
    {
      id: "cp-1",
      styleCode: "KIPRUN-KID-GRIP",
      stageId: "sg-so-2",
      sampleRound: "PP",
      title: "Kiểm soát tách keo đế - mũ (Bonding Fail lịch sử)",
      description: "Mẫu từng fail test kéo Bonding do sót nước xử lý 258H. Bắt buộc kiểm 100% thời gian sấy hoạt hóa và test kéo đầu ca.",
      checkMethod: "Test kéo Bonding Lab Mẫu 3.2 + kéo nhẹ 360°",
      isActive: true,
      createdBy: "u-pgd",
      createdBySnap: { id: "u-pgd", employeeCode: "TBS-PGD", fullName: "Nguyễn Thị Tâm", role: "DIRECTOR" },
      createdAt: "2026-12-01T08:00:00Z",
      updatedAt: "2026-12-12T09:15:00Z",
      editHistory: [],
    },
    {
      id: "cp-2",
      styleCode: "SOFT-140WS",
      stageId: "sg-so-1",
      sampleRound: "CONFIRM",
      title: "Keo không bám đế vùng gót & eo trong",
      description: "Kiểm kỹ bước mài đế và quét primer trước khi qua băng tải nhiệt. Ghi nhận báo cáo Bonding về Lab Mẫu 3.1 / 3.2 Testing.",
      checkMethod: "Kiểm tra UV + đo nhiệt độ sấy keo chuẩn",
      isActive: true,
      createdBy: "u-thoa",
      createdBySnap: { id: "u-thoa", employeeCode: "QA-004", fullName: "Trần Kim Thoa", role: "QA" },
      createdAt: "2026-12-03T10:00:00Z",
      updatedAt: "2026-12-15T14:20:00Z",
      editHistory: [],
    },
    {
      id: "cp-3",
      styleCode: "TS-190-MS",
      stageId: "sg-pr-2",
      sampleRound: "SMS",
      title: "Độ sắc nét & căn tâm Logo ép nhiệt / In lụa",
      description: "Khách WWW yêu cầu logo gót không lệch tâm > 1mm, không rổ mực và không cháy bề mặt PU.",
      checkMethod: "Dưỡng đo vị trí logo + kiểm màu đèn D65",
      isActive: true,
      createdBy: "u-diep",
      createdBySnap: { id: "u-diep", employeeCode: "QA-001", fullName: "Vũ Thị Điệp", role: "QA" },
      createdAt: "2026-12-05T08:30:00Z",
      updatedAt: "2026-12-16T11:00:00Z",
      editHistory: [],
    },
    {
      id: "cp-4",
      styleCode: "TBS-RUN-2601",
      stageId: "sg-st-1",
      sampleRound: "SMS",
      title: "Mật độ chỉ & tránh nhăn đùn mũ giày (M14)",
      description: "Kiểm chặt lực căng chỉ Tổ May 1–3, tránh bỏ mũi sụp mí (M02) và lỏng khoen ôzê (M18).",
      checkMethod: "So mẫu CFM + thước SPI",
      isActive: true,
      createdBy: "u-thoa",
      createdBySnap: { id: "u-thoa", employeeCode: "QA-004", fullName: "Trần Kim Thoa", role: "QA" },
      createdAt: "2026-12-08T09:00:00Z",
      updatedAt: "2026-12-17T08:40:00Z",
      editHistory: [],
    },
  ];

  // Generate 105 days of realistic QA reports so Week / Month / Year views & Six Sigma p-Charts are rich and accurate to KPI targets!
  const rand = seededRand(20261219);
  const styles = ["KIPRUN-KID-GRIP", "SOFT-140WS", "TS-190-MS", "TBS-RUN-2601", "AGILITY-100"];
  const rounds: QcInspection["sampleRound"][] = ["PROTO", "SMS", "FIT", "CONFIRM", "PP"];
  const qaOwnerByWs: Record<string, UserRecord> = {
    "ws-input": users.find((u) => u.id === "u-oai")!,
    "ws-cut": users.find((u) => u.id === "u-diep")!,
    "ws-print": users.find((u) => u.id === "u-diep")!,
    "ws-stitch": users.find((u) => u.id === "u-thoa")!,
    "ws-sole": users.find((u) => u.id === "u-thoa")!,
    "ws-last": users.find((u) => u.id === "u-thoa")!,
  };

  const qcInspections: QcInspection[] = [];
  let seq = 1;

  for (let daysAgo = 90; daysAgo >= 0; daysAgo--) {
    const dateStr = ymdOffset(daysAgo);
    const ticketsToday = daysAgo <= 1 ? 6 : daysAgo <= 30 ? 3 : 2;
    for (let t = 0; t < ticketsToday; t++) {
      const ws = workshops[(daysAgo + t) % workshops.length];
      const wsLines = lines.filter((l) => l.workshopId === ws.id);
      const wsStages = stages.filter((s) => s.workshopId === ws.id);
      const line = wsLines[Math.floor(rand() * wsLines.length)];
      const stage = wsStages[Math.floor(rand() * wsStages.length)];
      const style = styles[Math.floor(rand() * styles.length)];
      const round = rounds[Math.floor(rand() * rounds.length)];
      const qa = qaOwnerByWs[ws.id] || users[3];
      const slot = WORK_HOUR_SLOTS[Math.floor(rand() * WORK_HOUR_SLOTS.length)];

      // Target defect rate slightly around official KPI (≤2% for Input/Cut/Print/Sole, ≤5% for Stitch/Last)
      const checkedQty = 120 + Math.floor(rand() * 140);
      const baseRate = ws.defectTargetPct === 2 ? 0.011 + rand() * 0.014 : 0.032 + rand() * 0.025;
      const hotspotBump = slot === "Chiều" && (ws.id === "ws-last" || ws.id === "ws-stitch") ? 0.015 : 0;
      const slotHour = slot === "Sáng" ? "08:30" : slot === "Chiều" ? "14:00" : "17:30";
      const targetDefPairs = Math.max(0, Math.round(checkedQty * (baseRate + hotspotBump)));

      const pool = defectCodes.filter((d) => d.applicableWorkshopIds.includes(ws.id));
      const defects: QcInspection["defects"] = [];
      let totalDefects = 0;
      let criticalCount = 0;
      let majorCount = 0;
      let minorCount = 0;

      if (targetDefPairs > 0 && pool.length > 0) {
        const distinct = Math.min(pool.length, targetDefPairs > 4 ? 2 : 1);
        const used = new Set<string>();
        for (let k = 0; k < distinct; k++) {
          const def = pool[Math.floor(rand() * pool.length)];
          if (used.has(def.id)) continue;
          used.add(def.id);
          const qty = k === 0 ? Math.max(1, Math.ceil(targetDefPairs * 0.65)) : Math.max(1, Math.floor(targetDefPairs * 0.35));
          defects.push({ defectCodeId: def.id, code: def.code, name: def.name, severity: def.defaultSeverity, qty });
          totalDefects += qty;
          if (def.defaultSeverity === "CRITICAL") criticalCount += qty;
          else if (def.defaultSeverity === "MAJOR") majorCount += qty;
          else minorCount += qty;
        }
      }

      const defectiveQty = Math.min(checkedQty, targetDefPairs);
      const passedQty = Math.max(0, checkedQty - defectiveQty);
      const rftPct = Number(((passedQty / checkedQty) * 100).toFixed(1));
      const docNo = `QA-${dateStr.replace(/-/g, "")}-${String(seq++).padStart(4, "0")}`;

      qcInspections.push({
        id: `qa-${seq}`,
        docNo,
        clientUuid: `seed-qa-${seq}`,
        inspectionDate: dateStr,
        inspectionType: ws.id === "ws-input" ? "INPUT_AUDIT" : ws.id === "ws-last" ? "ENDLINE" : "PROCESS_AUDIT",
        workshopId: ws.id,
        lineId: line.id,
        stageId: stage.id,
        soNumber: `SO26-${1040 + (seq % 28)}`,
        styleCode: style,
        patternName: style,
        zoneName:
          ws.id === "ws-cut"
            ? "Chặt"
            : ws.id === "ws-print"
            ? "In"
            : ws.id === "ws-stitch"
            ? "Mũ"
            : ws.id === "ws-sole"
            ? "Đế"
            : ws.id === "ws-last"
            ? "Gò"
            : "Đầu vào",
        processStageText: stage.name,
        sampleRound: round,
        workHourSlot: slot,
        checkedQty,
        passedQty,
        defectiveQty,
        totalDefects,
        criticalCount,
        majorCount,
        minorCount,
        rftPct,
        notes: "",
        defects,
        photos: [],
        createdBy: qa.id,
        createdBySnap: { id: qa.id, employeeCode: qa.employeeCode, fullName: qa.fullName, role: qa.role },
        createdAt: `${dateStr}T${slotHour}:00Z`,
        updatedAt: `${dateStr}T${slotHour}:00Z`,
        editHistory: [],
        isSuspiciousEdit: daysAgo === 2 && t === 0,
        isDeleted: false,
      });
    }
  }

  // CFA Inspections (owned by Trần Kim Thoa)
  const thoa = users.find((u) => u.id === "u-thoa")!;
  const cfaSeeds: Array<{ daysAgo: number; po: string; style: string; customer: string; lot: number; method: "AQL" | "FULL_100"; orderType: "NORMAL" | "SPECIAL_DOUBLE"; maj: number; min: number; crit: number; code?: string; name?: string; id?: string }> = [
    { daysAgo: 2, po: "PO-WWW-9021", style: "TBS-RUN-2601", customer: "WWW", lot: 500, method: "AQL", orderType: "NORMAL", maj: 2, min: 4, crit: 0, id: "g16", code: "G16", name: "Giày lem keo, lem nước xử lý" },
    { daysAgo: 5, po: "PO-WWW-7712", style: "TS-190-MS", customer: "WWW", lot: 1200, method: "AQL", orderType: "SPECIAL_DOUBLE", maj: 6, min: 5, crit: 0, id: "g15", code: "G15", name: "Giày hở keo" },
    { daysAgo: 8, po: "PO-DEC-3304", style: "KIPRUN-KID-GRIP", customer: "Decathlon", lot: 250, method: "AQL", orderType: "NORMAL", maj: 1, min: 2, crit: 0 },
    { daysAgo: 14, po: "PO-DEC-8980", style: "SOFT-140WS", customer: "Decathlon", lot: 650, method: "AQL", orderType: "NORMAL", maj: 4, min: 5, crit: 0, id: "g14", code: "G14", name: "Giày vênh đế" },
    { daysAgo: 21, po: "PO-WWW-7650", style: "AGILITY-100", customer: "WWW", lot: 90, method: "FULL_100", orderType: "NORMAL", maj: 0, min: 1, crit: 0 },
    { daysAgo: 32, po: "PO-WWW-7510", style: "TBS-RUN-2601", customer: "WWW", lot: 800, method: "AQL", orderType: "NORMAL", maj: 3, min: 4, crit: 0 },
  ];

  const cfaInspections: CfaInspection[] = cfaSeeds.map((s, idx) => {
    const dateStr = ymdOffset(s.daysAgo);
    const plan = calculateAqlPlan({ lotSize: s.lot, method: s.method, orderType: s.orderType, aqlMajor: 2.5 });
    const verdict = evaluateCfaResult({
      criticalCount: s.crit,
      majorCount: s.maj,
      minorCount: s.min,
      criticalAc: plan.criticalAc,
      majorAc: plan.majorAc,
      minorAc: plan.minorAc,
    });
    return {
      id: `cfa-${idx + 1}`,
      docNo: `CFA-${dateStr.replace(/-/g, "")}-${String(idx + 1).padStart(4, "0")}`,
      clientUuid: `seed-cfa-${idx + 1}`,
      inspectionDate: dateStr,
      poNumber: s.po,
      soNumber: `SO26-${1010 + idx}`,
      styleCode: s.style,
      customerName: s.customer,
      workshopId: "ws-last",
      lineId: "ln-la-1",
      lotSize: s.lot,
      inspectionMethod: s.method,
      orderType: s.orderType,
      aqlMajor: plan.aqlMajor,
      aqlMinor: plan.aqlMinor,
      codeLetter: plan.codeLetter,
      sampleSize: plan.sampleSize,
      criticalAc: plan.criticalAc,
      criticalRe: plan.criticalRe,
      majorAc: plan.majorAc,
      majorRe: plan.majorRe,
      minorAc: plan.minorAc,
      minorRe: plan.minorRe,
      actualCheckedQty: plan.sampleSize,
      criticalCount: s.crit,
      majorCount: s.maj,
      minorCount: s.min,
      result: verdict.result,
      notes: verdict.reasons.join(" "),
      defects: s.id ? [{ defectCodeId: s.id, code: s.code || "ERR", name: s.name || "Lỗi", severity: "MAJOR", qty: s.maj }] : [],
      photos: [],
      createdBy: thoa.id,
      createdBySnap: { id: thoa.id, employeeCode: thoa.employeeCode, fullName: thoa.fullName, role: thoa.role },
      createdAt: `${dateStr}T13:30:00Z`,
      updatedAt: `${dateStr}T13:30:00Z`,
      editHistory: [],
      isSuspiciousEdit: false,
      isDeleted: false,
    };
  });

  // Claims (managed by Trần Hoài Bảo — CLAIMS_MANAGER, Admin, Director)
  const exchangeRateVnd = 25450;
  const bao = users.find((u) => u.id === "u-bao")!;
  const claims: QualityClaim[] = [
    {
      id: "clm-1",
      claimNo: "CLM-2026-001",
      claimYear: 2026,
      poNumber: "PO-WWW-7712",
      styleCode: "TS-190-MS",
      customerName: "WWW",
      responsibleWorkshopId: "ws-last",
      defectSummary: "Hở keo mũi và eo trong phát hiện khi khách kiểm mẫu SMS (12 đôi).",
      amountUsd: 1180,
      exchangeRateVnd,
      amountVnd: 1180 * exchangeRateVnd,
      status: "INVESTIGATING",
      rootCause4m1e: "Method/Environment: Độ ẩm khu Gò tăng, thời gian sấy hoạt hóa keo chưa đủ chuẩn.",
      capaAction: "Khóa thời gian sấy tối thiểu 45s & test kéo Bonding 100% đầu ca qua Lab 3.2.",
      dueDate: ymdOffset(-7),
      createdBy: bao.id,
      createdBySnap: { id: bao.id, employeeCode: bao.employeeCode, fullName: bao.fullName, role: bao.role },
      createdAt: "2026-12-09T09:00:00Z",
      updatedAt: "2026-12-14T10:00:00Z",
      editHistory: [],
    },
    {
      id: "clm-2",
      claimNo: "CLM-2026-002",
      claimYear: 2026,
      poNumber: "PO-DEC-8980",
      styleCode: "SOFT-140WS",
      customerName: "Decathlon",
      responsibleWorkshopId: "ws-print",
      defectSummary: "In logo rổ mực và lệch vị trí trên thân ngoài (18 đôi mẫu).",
      amountUsd: 760,
      exchangeRateVnd,
      amountVnd: 760 * exchangeRateVnd,
      status: "CAPA_PENDING",
      rootCause4m1e: "Machine/Material: Lưới in bị bám mực khô + kiểm soát độ nhớt sơn chưa đạt.",
      capaAction: "Vệ sinh lưới in mỗi 2 giờ và chuẩn hóa dưỡng căn tâm logo.",
      dueDate: ymdOffset(-5),
      createdBy: bao.id,
      createdBySnap: { id: bao.id, employeeCode: bao.employeeCode, fullName: bao.fullName, role: bao.role },
      createdAt: "2026-12-02T14:00:00Z",
      updatedAt: "2026-12-11T15:00:00Z",
      editHistory: [],
    },
    {
      id: "clm-3",
      claimNo: "CLM-2025-014",
      claimYear: 2025,
      poNumber: "PO-WWW-6012",
      styleCode: "AGILITY-100",
      customerName: "WWW",
      responsibleWorkshopId: "ws-input",
      defectSummary: "Vật tư da lót sai ánh màu so với swatch đã duyệt.",
      amountUsd: 950,
      exchangeRateVnd,
      amountVnd: 950 * exchangeRateVnd,
      status: "CLOSED",
      rootCause4m1e: "Material: Nhà cung cấp giao lẫn 2 lô thuộc da.",
      capaAction: "Áp dụng kiểm ánh màu đèn D65 100% tại QA Đầu vào trước khi nhập kho.",
      dueDate: "2025-11-28",
      createdBy: bao.id,
      createdBySnap: { id: bao.id, employeeCode: bao.employeeCode, fullName: bao.fullName, role: bao.role },
      createdAt: "2025-10-18T08:00:00Z",
      updatedAt: "2025-11-25T16:00:00Z",
      editHistory: [],
    },
  ];

  // CAP WWW items (from Excel sheet "CAP WWW")
  const capItems: CapItem[] = [
    {
      id: "cap-1",
      capNo: "CAP-2026-W51-01",
      weekNo: isoWeekNumber(ymdOffset(2)),
      monthNo: new Date().getMonth() + 1,
      yearNo: 2026,
      workshopId: "ws-last",
      lineName: "Tổ Gò 1",
      styleCode: "KIPRUN-KID-GRIP",
      issueTitle: "Tách keo đế - mũ sau test Bonding Lab 3.2",
      analysis: "Nước xử lý 258H quét chưa đều vùng eo trong; nhiệt độ lò sấy hoạt hóa tụt 6°C vào ca chiều.",
      improvement: "Hiệu chuẩn lại đồng hồ nhiệt lò sấy, bổ sung check UV 100% trước khi ép đế & tái test Lab 3.2 đạt 4.2 N/mm.",
      targetDate: ymdOffset(-3),
      personInCharge: "Tổ trưởng Tổ Gò 1",
      inspectorName: "Trần Kim Thoa",
      status: "IN_PROGRESS",
      createdBy: thoa.id,
      createdBySnap: { id: thoa.id, employeeCode: thoa.employeeCode, fullName: thoa.fullName, role: thoa.role },
      createdAt: `${ymdOffset(3)}T09:00:00Z`,
      updatedAt: `${ymdOffset(1)}T15:00:00Z`,
      editHistory: [],
    },
    {
      id: "cap-2",
      capNo: "CAP-2026-W51-02",
      weekNo: isoWeekNumber(ymdOffset(4)),
      monthNo: new Date().getMonth() + 1,
      yearNo: 2026,
      workshopId: "ws-print",
      lineName: "Tổ In - Ép",
      styleCode: "TS-190-MS",
      issueTitle: "In logo bị lem và rổ mực (I05 / I07)",
      analysis: "Pha độ nhớt mực vượt chuẩn và lưới in chưa thay sau mẻ mẫu dài.",
      improvement: "Thiết lập bảng kiểm tra độ nhớt đầu ca & thay khung lụa định kỳ mỗi 200 lần kéo.",
      targetDate: ymdOffset(-1),
      personInCharge: "Phụ trách Tổ In - Ép",
      inspectorName: "Vũ Thị Điệp",
      status: "VERIFIED",
      createdBy: "u-diep",
      createdBySnap: { id: "u-diep", employeeCode: "QA-001", fullName: "Vũ Thị Điệp", role: "QA" },
      createdAt: `${ymdOffset(5)}T10:30:00Z`,
      updatedAt: `${ymdOffset(1)}T11:00:00Z`,
      editHistory: [],
    },
    {
      id: "cap-3",
      capNo: "CAP-2026-W50-03",
      weekNo: isoWeekNumber(ymdOffset(9)),
      monthNo: new Date().getMonth() + 1,
      yearNo: 2026,
      workshopId: "ws-stitch",
      lineName: "Tổ May 2",
      styleCode: "TBS-RUN-2601",
      issueTitle: "May sụp mí & bỏ mũi vùng mũi giày (M02)",
      analysis: "Đổi mã vật tư da mềm sang lưới 2 lớp nhưng chưa chỉnh lại lực ép chân vịt.",
      improvement: "Cập nhật SOP chỉnh máy may & kiểm 3 đôi đầu chuyền (First-Piece) trước khi may loạt.",
      targetDate: ymdOffset(2),
      personInCharge: "Tổ trưởng Tổ May 2",
      inspectorName: "Trần Kim Thoa",
      status: "CLOSED",
      createdBy: thoa.id,
      createdBySnap: { id: thoa.id, employeeCode: thoa.employeeCode, fullName: thoa.fullName, role: thoa.role },
      createdAt: `${ymdOffset(10)}T08:30:00Z`,
      updatedAt: `${ymdOffset(2)}T16:20:00Z`,
      editHistory: [],
    },
  ];

  // Recycling / Rework Monthly Records (from Excel "Tái chế tháng" & "SL kiểm + SL tái chế NM1")
  const recycleRecords: RecycleRecord[] = [
    { id: "rc-1", recordDate: ymdOffset(2), weekNo: isoWeekNumber(ymdOffset(2)), monthNo: 12, yearNo: 2026, workshopId: "ws-last", styleCode: "KIPRUN-KID-GRIP", poNumber: "PO-DEC-8980", issueSummary: "Hở keo mũi nhẹ + lem keo viền đế", inspectedQty: 400, reworkQty: 8, causeType: "SUBJECTIVE", source: "INSPECTION_ROOM", handleMethod: "Vệ sinh & ép lại keo đạt", createdBy: thoa.id, createdBySnap: { id: thoa.id, employeeCode: thoa.employeeCode, fullName: thoa.fullName, role: thoa.role }, createdAt: `${ymdOffset(2)}T14:00:00Z` },
    { id: "rc-2", recordDate: ymdOffset(4), weekNo: isoWeekNumber(ymdOffset(4)), monthNo: 12, yearNo: 2026, workshopId: "ws-stitch", styleCode: "TBS-RUN-2601", poNumber: "PO-WWW-9021", issueSummary: "Đường may chóp mũi lệch nhẹ, chỉ dư", inspectedQty: 500, reworkQty: 7, causeType: "SUBJECTIVE", source: "INSPECTION_ROOM", handleMethod: "May lại & cắt chỉ gọn", createdBy: thoa.id, createdBySnap: { id: thoa.id, employeeCode: thoa.employeeCode, fullName: thoa.fullName, role: thoa.role }, createdAt: `${ymdOffset(4)}T15:00:00Z` },
    { id: "rc-3", recordDate: ymdOffset(7), weekNo: isoWeekNumber(ymdOffset(7)), monthNo: 12, yearNo: 2026, workshopId: "ws-input", styleCode: "TS-190-MS", poNumber: "PO-WWW-7712", issueSummary: "Da lót có thẹo rỗ vùng biên từ NCC", inspectedQty: 600, reworkQty: 14, causeType: "OBJECTIVE", source: "INPUT_QA", handleMethod: "Trả về NCC & đổi cuộn mới", createdBy: "u-oai", createdBySnap: { id: "u-oai", employeeCode: "QA-003", fullName: "Trần Thanh Oai", role: "QA" }, createdAt: `${ymdOffset(7)}T10:00:00Z` },
    { id: "rc-4", recordDate: ymdOffset(12), weekNo: isoWeekNumber(ymdOffset(12)), monthNo: 12, yearNo: 2026, workshopId: "ws-print", styleCode: "SOFT-140WS", poNumber: "PO-DEC-3304", issueSummary: "Logo gót bị rổ mực", inspectedQty: 320, reworkQty: 6, causeType: "SUBJECTIVE", source: "CUSTOMER_AUDIT", handleMethod: "Tẩy & in ép lại đạt chuẩn", createdBy: "u-diep", createdBySnap: { id: "u-diep", employeeCode: "QA-001", fullName: "Vũ Thị Điệp", role: "QA" }, createdAt: `${ymdOffset(12)}T11:30:00Z` },
    { id: "rc-5", recordDate: ymdOffset(19), weekNo: isoWeekNumber(ymdOffset(19)), monthNo: 12, yearNo: 2026, workshopId: "ws-last", styleCode: "AGILITY-100", poNumber: "PO-WWW-7650", issueSummary: "Vết dơ keo nhẹ trên đế trắng", inspectedQty: 450, reworkQty: 5, causeType: "OBJECTIVE", source: "CUSTOMER_AUDIT", handleMethod: "Vệ sinh lại bằng dung môi chuẩn", createdBy: thoa.id, createdBySnap: { id: thoa.id, employeeCode: thoa.employeeCode, fullName: thoa.fullName, role: thoa.role }, createdAt: `${ymdOffset(19)}T16:00:00Z` },
    { id: "rc-6", recordDate: ymdOffset(35), weekNo: isoWeekNumber(ymdOffset(35)), monthNo: 11, yearNo: 2026, workshopId: "ws-cut", styleCode: "TS-190-MS", poNumber: "PO-WWW-7510", issueSummary: "Chặt pho gót lẹm", inspectedQty: 500, reworkQty: 9, causeType: "SUBJECTIVE", source: "INPUT_QA", handleMethod: "Tái chế & chặt lại", createdBy: "u-diep", createdBySnap: { id: "u-diep", employeeCode: "QA-001", fullName: "Vũ Thị Điệp", role: "QA" }, createdAt: `${ymdOffset(35)}T09:00:00Z` },
  ];

  // Active Sample Center LAB Facilities: Lab Mẫu 3.1 Testing & Lab Mẫu 3.2 Testing
  const labSeeds: Array<{ daysAgo: number; fac: LabFacilityCode; type: LabTestType; style: string; color: string; po: string; tested: number; failed: number; cond: string; testerId: string }> = [
    { daysAgo: 1, fac: "LAB_31", type: "PHYSICAL", style: "TBS-RUN-2601", color: "BLK/WHT", po: "SO26-1099", tested: 12, failed: 0, cond: "Độ bền xé rách & gập uốn đạt chuẩn WWW", testerId: "u-tan" },
    { daysAgo: 2, fac: "LAB_31", type: "COLOR_FASTNESS", style: "TS-190-MS", color: "NAV/RED", po: "SO26-1088", tested: 8, failed: 0, cond: "Độ bền màu ma sát ướt đạt Grade 4", testerId: "u-hai" },
    { daysAgo: 1, fac: "LAB_32", type: "BONDING", style: "KIPRUN-KID-GRIP", color: "GREY/BLK", po: "4511227820", tested: 10, failed: 2, cond: "Tách keo vùng eo trong (2.4 N/mm < 3.0 N/mm)", testerId: "u-vu" },
    { daysAgo: 3, fac: "LAB_32", type: "BONDING", style: "SOFT-140WS", color: "BLK", po: "90242", tested: 12, failed: 1, cond: "Keo chưa bám chắc gót đế cao su", testerId: "u-hai" },
    { daysAgo: 2, fac: "LAB_31", type: "BONDING", style: "TBS-RUN-2601", color: "WHT/GRN", po: "TECH-2026-12", tested: 15, failed: 0, cond: "Thử nghiệm công thức keo Primer mới đạt 4.5 N/mm", testerId: "u-hang" },
    { daysAgo: 4, fac: "LAB_31", type: "ABRASION", style: "AGILITY-100", color: "BLK", po: "TECH-2026-11", tested: 6, failed: 0, cond: "Mài mòn đế DIN đạt 98 mm³ (< 150)", testerId: "u-uyen" },
    { daysAgo: 1, fac: "LAB_32", type: "SAFETY", style: "KIPRUN-KID-GRIP", color: "GREY/BLK", po: "PO-DEC-8980", tested: 20, failed: 0, cond: "Safety Test Prop 65 (Cd/Pb) đạt chuẩn", testerId: "u-long" },
    { daysAgo: 3, fac: "LAB_31", type: "BONDING", style: "TS-190-MS", color: "BLK", po: "PO-WWW-7712", tested: 16, failed: 1, cond: "1 mẫu mũi đạt sát ngưỡng (2.8 N/mm) — yêu cầu kiểm lại", testerId: "u-hieu" },
    { daysAgo: 5, fac: "LAB_31", type: "PHYSICAL", style: "SOFT-140WS", color: "WHT", po: "PO-WWW-7650", tested: 10, failed: 0, cond: "Thử kéo dây quai đạt 420N", testerId: "u-ha" },
    { daysAgo: 11, fac: "LAB_32", type: "BONDING", style: "TBS-RUN-2601", color: "BLK", po: "SO26-1020", tested: 12, failed: 0, cond: "Bonding đạt 3.9 N/mm toàn chu vi", testerId: "u-tan" },
  ];

  const labTests: LabTestRecord[] = [
    // --- Connected Pipeline Seed Records (from real Excel tracking sheets) ---
    {
      id: "lab-pipe-1",
      reportNo: `LAB-${ymdOffset(0).replace(/-/g, "")}-P01`,
      testDate: ymdOffset(0),
      receivedDate: ymdOffset(0),
      weekNo: isoWeekNumber(ymdOffset(0)),
      monthNo: Number(ymdOffset(0).slice(5, 7)),
      yearNo: Number(ymdOffset(0).slice(0, 4)),
      facility: "LAB_31",
      testType: "PHYSICAL",
      taskCategory: "SPEC_REVIEW",
      specTestType: "COLOR",
      workflowStage: "READY_FOR_TEST",
      testStage: "FIRST_TEST",
      brand: "MERRELL",
      developmentTeam: "TBS Merrell PD Team",
      requestedLevel: "4 - Adult Casual",
      pdName: "MAI",
      materialName: "1.2-1.4MM CORBETT WP SPLIT LEATHER",
      colorway: "EARTHEN 029-31-10",
      vendor: "PONY",
      application: "Leather Upper",
      materialType: "new color",
      submissionNo: "21004551",
      season: "SS28",
      specDecision: "NEED_TEST",
      retestRound: 1,
      styleCode: "J038275",
      poNumber: "SPEC-MRL-01",
      samplesTested: 1,
      samplesFailed: 0,
      result: "PENDING",
      conditionSummary: "Test Color — Liệu nhắc lại màu mới → Chuyển thẳng Hiệu test",
      testerName: "Nguyễn Thị Hải",
      createdBy: "u-hai",
      createdBySnap: { id: "u-hai", employeeCode: "102012039", fullName: "Nguyễn Thị Hải", role: "QA_LAB" },
      createdAt: `${ymdOffset(0)}T08:10:00Z`,
    },
    {
      id: "lab-pipe-2",
      reportNo: `LAB-${ymdOffset(0).replace(/-/g, "")}-P02`,
      testDate: ymdOffset(0),
      receivedDate: ymdOffset(0),
      weekNo: isoWeekNumber(ymdOffset(0)),
      monthNo: Number(ymdOffset(0).slice(5, 7)),
      yearNo: Number(ymdOffset(0).slice(0, 4)),
      facility: "LAB_31",
      testType: "PHYSICAL",
      taskCategory: "SPEC_REVIEW",
      specTestType: "COMPLETE",
      workflowStage: "READY_FOR_TEST",
      testStage: "FIRST_TEST",
      brand: "CAT",
      developmentTeam: "62093 TBS CAT PD Team",
      requestedLevel: "4 - Adult Casual",
      pdName: "HÂN",
      materialName: "22MM HY-4884 ELASTIC GORE",
      colorway: "TUFFET 16-1106TPG",
      vendor: "LỰC THIÊN",
      application: "Gore",
      materialType: "new material",
      submissionNo: "14012880",
      season: "SS28",
      specDecision: "NEED_TEST",
      retestRound: 1,
      styleCode: "P111271",
      poNumber: "SPEC-CAT-02",
      samplesTested: 1,
      samplesFailed: 0,
      result: "PENDING",
      conditionSummary: "Test Complete — Vật tư mới hoàn toàn → Chuyển thẳng Hiệu test",
      testerName: "Lê Thị Thúy Hằng",
      createdBy: "u-hang",
      createdBySnap: { id: "u-hang", employeeCode: "111505114", fullName: "Lê Thị Thúy Hằng", role: "QA_LAB" },
      createdAt: `${ymdOffset(0)}T08:25:00Z`,
    },
    {
      id: "lab-pipe-3",
      reportNo: `LAB-${ymdOffset(1).replace(/-/g, "")}-P03`,
      testDate: ymdOffset(1),
      receivedDate: ymdOffset(1),
      weekNo: isoWeekNumber(ymdOffset(1)),
      monthNo: Number(ymdOffset(1).slice(5, 7)),
      yearNo: Number(ymdOffset(1).slice(0, 4)),
      facility: "LAB_31",
      testType: "COLOR_FASTNESS",
      taskCategory: "SPEC_REVIEW",
      specTestType: "COLOR",
      workflowStage: "READY_FOR_TEST",
      testStage: "FIRST_TEST",
      brand: "SAUCONY",
      developmentTeam: "TBS Saucony PD Team",
      requestedLevel: "5 - Performance",
      pdName: "TUYẾT",
      materialName: "BC-ML0878 MESH",
      colorway: "SEA FOAM 14-6007 TPG",
      vendor: "BOCAN",
      application: "Textile Upper",
      materialType: "new color",
      submissionNo: "11008434",
      season: "SS28",
      specDecision: "NEED_TEST",
      cutQty: 4,
      cutByName: "Thái Thị Tân",
      cutDate: ymdOffset(0),
      retestRound: 1,
      styleCode: "S21034-210",
      poNumber: "SPEC-SAU-03",
      samplesTested: 4,
      samplesFailed: 0,
      result: "PENDING",
      conditionSummary: "Đã cắt 4 liệu bởi Thái Thị Tân — Chờ Bùi Văn Hiệu tiến hành test",
      testerName: "Lê Thị Thúy Hằng",
      createdBy: "u-hang",
      createdBySnap: { id: "u-hang", employeeCode: "111505114", fullName: "Lê Thị Thúy Hằng", role: "QA_LAB" },
      createdAt: `${ymdOffset(1)}T09:00:00Z`,
    },
    {
      id: "lab-pipe-4",
      reportNo: `LAB-${ymdOffset(1).replace(/-/g, "")}-P04`,
      testDate: ymdOffset(1),
      receivedDate: ymdOffset(1),
      weekNo: isoWeekNumber(ymdOffset(1)),
      monthNo: Number(ymdOffset(1).slice(5, 7)),
      yearNo: Number(ymdOffset(1).slice(0, 4)),
      facility: "LAB_31",
      testType: "PHYSICAL",
      taskCategory: "SPEC_REVIEW",
      specTestType: "COMPLETE",
      workflowStage: "TESTING",
      testStage: "FIRST_TEST",
      brand: "MERRELL",
      developmentTeam: "TBS Merrell PD Team",
      requestedLevel: "4 - Adult Casual",
      pdName: "HIỀN",
      materialName: "DLS2158 WP TEXTILE",
      colorway: "LODEN 045-36-09",
      vendor: "FORGOOD",
      application: "Textile Upper",
      materialType: "new material",
      submissionNo: "11009012",
      season: "SS28",
      specDecision: "NEED_TEST",
      cutQty: 6,
      cutByName: "Thái Thị Tân",
      cutDate: ymdOffset(1),
      testedByName: "Bùi Văn Hiệu",
      testedDate: ymdOffset(0),
      skuCount: 1,
      retestRound: 1,
      styleCode: "J00003308",
      poNumber: "SPEC-MRL-04",
      samplesTested: 6,
      samplesFailed: 0,
      result: "PENDING",
      conditionSummary: "Bùi Văn Hiệu đang tiến hành test cơ lý 3.1 (chưa có kết quả)",
      testerName: "Nguyễn Thị Hải",
      createdBy: "u-hai",
      createdBySnap: { id: "u-hai", employeeCode: "102012039", fullName: "Nguyễn Thị Hải", role: "QA_LAB" },
      createdAt: `${ymdOffset(1)}T10:15:00Z`,
    },
    {
      id: "lab-pipe-5",
      reportNo: `LAB-${ymdOffset(1).replace(/-/g, "")}-P05`,
      testDate: ymdOffset(1),
      receivedDate: ymdOffset(2),
      weekNo: isoWeekNumber(ymdOffset(1)),
      monthNo: Number(ymdOffset(1).slice(5, 7)),
      yearNo: Number(ymdOffset(1).slice(0, 4)),
      facility: "LAB_31",
      testType: "PHYSICAL",
      taskCategory: "LAB31_SLIP",
      specTestType: "COMPLETE",
      workflowStage: "TESTED_PENDING_RESULT",
      testStage: "FIRST_TEST",
      brand: "MERRELL",
      developmentTeam: "TBS Merrell PD Team",
      materialName: "JW-B054 250G + 4MM FOAM",
      colorway: "BLACK 139-18-00",
      vendor: "JIA WEI",
      application: "Textile Lining",
      materialType: "new material",
      submissionNo: "11005251",
      season: "SS28",
      outsoleCode: "MR-1854",
      cutQty: 5,
      cutByName: "Thái Thị Tân",
      cutDate: ymdOffset(1),
      testedByName: "Bùi Văn Hiệu",
      testedDate: ymdOffset(0),
      skuCount: 1,
      retestRound: 1,
      styleCode: "11005251",
      poNumber: "SLIP-MRL-05",
      samplesTested: 5,
      samplesFailed: 0,
      result: "PENDING",
      conditionSummary: "Đã test xong bởi Bùi Văn Hiệu — Chờ Uyên / Long / Hà nhập kết quả PASS/FAIL",
      testerName: "Bùi Văn Hiệu",
      createdBy: "u-hai",
      createdBySnap: { id: "u-hai", employeeCode: "102012039", fullName: "Nguyễn Thị Hải", role: "QA_LAB" },
      createdAt: `${ymdOffset(1)}T11:30:00Z`,
    },
    {
      id: "lab-pipe-6",
      reportNo: `LAB-${ymdOffset(1).replace(/-/g, "")}-P06`,
      testDate: ymdOffset(1),
      receivedDate: ymdOffset(2),
      weekNo: isoWeekNumber(ymdOffset(1)),
      monthNo: Number(ymdOffset(1).slice(5, 7)),
      yearNo: Number(ymdOffset(1).slice(0, 4)),
      facility: "LAB_32",
      testType: "SAFETY",
      taskCategory: "PROP65_32",
      specTestType: "COMPLETE",
      workflowStage: "TESTED_PENDING_RESULT",
      testStage: "FIRST_TEST",
      brand: "SAUCONY",
      collectionName: "SS28-Ride Millennium",
      groupName: "SAUCONY",
      rangeName: "RIDE",
      pdName: "HẢO",
      materialName: "MAIPO 3 MJ WHOLE SHOE",
      colorway: "FOREST/ORANGE",
      submissionNo: "656167",
      testedByName: "Bùi Văn Hiệu",
      testedDate: ymdOffset(0),
      skuCount: 1,
      retestRound: 1,
      styleCode: "S71040-1",
      poNumber: "PROP65-06",
      samplesTested: 2,
      samplesFailed: 0,
      result: "PENDING",
      conditionSummary: "Đã test xong bởi Bùi Văn Hiệu — Chờ Long nhập KQ 3.2 & Prop 65 (Cd/Pb)",
      testerName: "Bùi Văn Hiệu",
      createdBy: "u-hang",
      createdBySnap: { id: "u-hang", employeeCode: "111505114", fullName: "Lê Thị Thúy Hằng", role: "QA_LAB" },
      createdAt: `${ymdOffset(1)}T13:15:00Z`,
    },
    ...labSeeds.map((s, idx) => {
    const d = ymdOffset(s.daysAgo);
    const tester = users.find((u) => u.id === s.testerId) || users[7];
    return {
      id: `lab-${idx + 1}`,
      reportNo: `LAB-${d.replace(/-/g, "")}-${String(idx + 1).padStart(3, "0")}`,
      testDate: d,
      weekNo: isoWeekNumber(d),
      monthNo: Number(d.slice(5, 7)),
      yearNo: Number(d.slice(0, 4)),
      facility: s.fac,
      testType: s.type,
      workflowStage: (s.failed > 0 ? "FAIL_WAIT_RETEST" : "COMPLETED") as LabTestRecord["workflowStage"],
      testStage: "FIRST_TEST" as LabTestRecord["testStage"],
      retestRound: 1,
      isFinalPass: s.failed === 0,
      styleCode: s.style,
      colorway: s.color,
      poNumber: s.po,
      samplesTested: s.tested,
      samplesFailed: s.failed,
      result: (s.failed > 0 ? "FAIL" : "PASS") as LabTestRecord["result"],
      conditionSummary: s.cond,
      testerName: tester.fullName,
      createdBy: tester.id,
      createdBySnap: { id: tester.id, employeeCode: tester.employeeCode, fullName: tester.fullName, role: tester.role },
      createdAt: `${d}T10:00:00Z`,
    };
  })];

  const smartAlerts: SmartAlert[] = [
    {
      id: "al-1",
      alertType: "LAB_FAIL",
      severity: "CRITICAL",
      workshopId: "ws-sole",
      message: "Lab Mẫu 3.2 Testing FAIL Bonding: KIPRUN-KID-GRIP (P/O 4511227820) — 2/10 mẫu tách keo eo trong (2.4 N/mm < 3.0 N/mm).",
      isResolved: false,
      createdAt: `${ymdOffset(1)}T11:00:00Z`,
    },
    {
      id: "al-2",
      alertType: "CFA_FAIL",
      severity: "CRITICAL",
      workshopId: "ws-last",
      message: "CFA PO-WWW-7712 (TS-190-MS) có 6 lỗi Nặng vượt ngưỡng Ac=5 — Trần Kim Thoa đã lập biên bản.",
      isResolved: false,
      createdAt: `${ymdOffset(5)}T14:00:00Z`,
    },
    {
      id: "al-3",
      alertType: "SUSPICIOUS_EDIT",
      severity: "WARNING",
      workshopId: "ws-stitch",
      message: "Cảnh báo Audit: 1 báo cáo QA được cập nhật số liệu sau ca — Admin & PGĐ cần kiểm tra.",
      isResolved: false,
      createdAt: `${ymdOffset(2)}T16:45:00Z`,
    },
  ];

  // Sample Audit Logs including Director login (visible ONLY to ADMIN)
  const auditLogs: AuditLogEntry[] = [
    {
      id: "log-1",
      entityType: "AUTH",
      entityId: "u-pgd",
      action: "LOGIN",
      actorId: "u-pgd",
      actorName: "Nguyễn Thị Tâm",
      actorRole: "DIRECTOR",
      reason: "PGĐ QLCL đăng nhập xem Dashboard điều hành",
      createdAt: nowIso,
    },
    {
      id: "log-2",
      entityType: "CAP",
      entityId: "cap-1",
      action: "CREATE",
      actorId: "u-thoa",
      actorName: "Trần Kim Thoa",
      actorRole: "QA",
      afterData: { capNo: "CAP-2026-W51-01", styleCode: "KIPRUN-KID-GRIP" },
      reason: "Tạo hành động CAP sau fail Bonding Lab 3.2",
      createdAt: `${ymdOffset(3)}T09:00:00Z`,
    },
    {
      id: "log-3",
      entityType: "CLAIM",
      entityId: "clm-1",
      action: "UPDATE",
      actorId: "u-bao",
      actorName: "Trần Hoài Bảo",
      actorRole: "CLAIMS_MANAGER",
      afterData: { status: "INVESTIGATING" },
      reason: "TP HTQLCL cập nhật trạng thái xử lý Claim WWW",
      createdAt: `${ymdOffset(4)}T14:15:00Z`,
    },
    {
      id: "log-4",
      entityType: "LAB",
      entityId: "lab-3",
      action: "CREATE",
      actorId: "u-vu",
      actorName: "Lê Trường Vũ",
      actorRole: "QA_LAB",
      afterData: { reportNo: "LAB-FAIL", facility: "LAB_32", result: "FAIL" },
      reason: "Ghi nhận kết quả test Bonding fail",
      createdAt: `${ymdOffset(1)}T10:30:00Z`,
    },
    {
      id: "log-5",
      entityType: "AUTH",
      entityId: "u-admin",
      action: "LOGIN",
      actorId: "u-admin",
      actorName: "Ngô Kim Thành",
      actorRole: "ADMIN",
      reason: "Admin quản trị hệ thống đăng nhập",
      createdAt: nowIso,
    },
  ];

  return {
    version: 2,
    exchangeRateVnd,
    chainKpis,
    users,
    workshops,
    lines,
    stages,
    defectCategories,
    defectCodes,
    criticalPoints,
    qcInspections,
    cfaInspections,
    claims,
    capItems,
    recycleRecords,
    labTests,
    smartAlerts,
    auditLogs,
  };
}
