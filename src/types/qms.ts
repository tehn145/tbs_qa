export type UserRole = "ADMIN" | "DIRECTOR" | "LAB_MANAGER" | "CLAIMS_MANAGER" | "QA" | "QA_LAB";

export type TaskScope =
  | "ADMIN_ALL"
  | "DIRECTOR_VIEW"
  | "LAB_MANAGER"
  | "CLAIMS_AND_INPUT_REVIEW"
  | "QA_DIEP_STOCK"
  | "QA_HIEN_CFM"
  | "QA_OAI_MATERIAL"
  | "QA_THOA_SAMPLE"
  | "LAB_TAN_CUT"
  | "LAB_HAI_MERRELL"
  | "LAB_HANG_CAT_SAUCONY"
  | "LAB_LONG_PROP65"
  | "LAB_UYEN_31_SLIP"
  | "LAB_HIEU_SKU"
  | "LAB_HA_COMPOUND_34";

export type InspectionUnit = "DOI" | "CHIEC" | "CHI_TIET" | "TAM" | "MET";
export type LabBrand = "CAT" | "MERRELL" | "SAUCONY" | "OTHER";
export type LabTaskCategory =
  | "STANDARD_TEST"
  | "CUT_MATERIAL"
  | "SPEC_REVIEW"
  | "PROP65_32"
  | "LAB31_SLIP"
  | "TEST_EXECUTION"
  | "COMPOUND_34";

export type DefectSeverity = "MINOR" | "MAJOR" | "CRITICAL";
export type InspectionType = "INLINE" | "ENDLINE" | "INPUT_AUDIT" | "PROCESS_AUDIT";
export type SampleRound = "PROTO" | "SMS" | "FIT" | "CONFIRM" | "PP" | "OTHER";
export type CfaMethod = "AQL" | "FULL_100";
export type CfaOrderType = "NORMAL" | "SPECIAL_DOUBLE";
export type CfaResult = "PASS" | "FAIL";
export type ClaimStatus = "OPEN" | "INVESTIGATING" | "CAPA_PENDING" | "CLOSED";
export type CapStatus = "OPEN" | "IN_PROGRESS" | "VERIFIED" | "CLOSED";
export type RecycleCause = "SUBJECTIVE" | "OBJECTIVE";
export type RecycleSource = "CUSTOMER_AUDIT" | "INSPECTION_ROOM" | "INPUT_QA";
export type LabFacilityCode = "LAB_31" | "LAB_32" | "LAB_T2_TECH" | "LAB_T34_PROD";
export type LabTestType = "BONDING" | "PHYSICAL" | "SAFETY" | "COLOR_FASTNESS" | "ABRASION";
export type AlertType = "RFT_DROP" | "REPEAT_DEFECT_3X" | "CFA_FAIL" | "SUSPICIOUS_EDIT" | "LAB_FAIL" | "KPI_BREACH" | "REMINDER";
export type AlertSeverity = "WARNING" | "CRITICAL";

export interface ActorSnapshot {
  id: string;
  employeeCode: string;
  fullName: string;
  role: UserRole;
}

export interface EditHistoryEntry {
  at: string;
  by: ActorSnapshot;
  reason: string;
  changes: Record<string, { before: unknown; after: unknown }>;
}

export interface UserRecord {
  id: string;
  employeeCode: string;
  fullName: string;
  title?: string;
  email: string;
  passwordHash: string;
  passwordEnc?: string; // AES-256-GCM encrypted vault strictly for Admin-only recovery
  passwordChangedAt?: string | null;
  role: UserRole;
  taskScope?: TaskScope;
  workshopIds: string[];
  canCfa?: boolean;
  labAccess?: boolean;
  avatarUrl?: string;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
}

export interface SafeUser {
  id: string;
  employeeCode: string;
  fullName: string;
  title?: string;
  email: string;
  role: UserRole;
  taskScope?: TaskScope;
  workshopIds: string[];
  canCfa?: boolean;
  labAccess?: boolean;
  avatarUrl?: string;
  isActive: boolean;
  passwordChangedAt?: string | null;
  lastLoginAt?: string | null;
  createdAt: string;
}

export interface Workshop {
  id: string;
  code: string;
  name: string;
  sortOrder: number;
  defectTargetPct: number; // Max allowed defect rate from KPI sheet (e.g. 2% or 5%)
  rftTargetPct: number;    // 100 - defectTargetPct (e.g. 98% or 95%)
  rftWarningPct: number;
  ownerNames?: string;
  isActive: boolean;
}

export interface Line {
  id: string;
  workshopId: string;
  code: string;
  name: string;
  isActive: boolean;
}

export interface Stage {
  id: string;
  workshopId: string;
  code: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

export interface DefectCategory {
  id: string;
  code: string;
  name: string;
  sortOrder: number;
}

export interface DefectCode {
  id: string;
  categoryId: string;
  code: string;
  name: string;
  defaultSeverity: DefectSeverity;
  applicableWorkshopIds: string[];
  isActive: boolean;
}

export interface EvidencePhoto {
  id: string;
  defectCodeId?: string;
  defectCodeName?: string;
  dataUrl: string;
  watermark: {
    timestamp: string;
    styleCode: string;
    refCode: string;
    workshopName: string;
    lineName: string;
    qcName: string;
  };
  sizeBytes: number;
  uploadedAt: string;
}

export interface LoggedDefect {
  defectCodeId: string;
  code: string;
  name: string;
  severity: DefectSeverity;
  qty: number;
  note?: string;
}

export interface StyleCriticalPoint {
  id: string;
  styleCode: string;
  stageId: string;
  sampleRound: SampleRound;
  title: string;
  description: string;
  checkMethod: string;
  okPhotoUrl?: string | null;
  ngPhotoUrl?: string | null;
  isActive: boolean;
  createdBy: string;
  createdBySnap: ActorSnapshot;
  createdAt: string;
  updatedBy?: string | null;
  updatedAt: string;
  editHistory: EditHistoryEntry[];
}

export interface QcInspection {
  id: string;
  docNo: string;
  clientUuid: string;
  inspectionDate: string; // YYYY-MM-DD
  inspectionType: InspectionType;
  workshopId: string;
  lineId: string;
  stageId: string;
  soNumber: string;
  styleCode: string;
  sampleRound: SampleRound;
  workHourSlot: string;
  unit?: InspectionUnit;
  processMode?: string; // e.g., "Gia công", "Nhà máy", "Nosew"
  subTask?: string;     // e.g., "Chặt", "In", "Ép", "Thêu", "CFM", "Da", "PU", "Mesh"
  materialType?: string; // Da / PU / Mesh / Stock / CFM
  materialGrade?: string; // Da đẹp / Da xấu / OK / Không OK
  usablePct?: number | null; // % da xài được (Oai)
  colorMatchOk?: boolean | null; // So màu đạt/không đạt (Oai)
  checkedQty: number;
  passedQty: number;
  defectiveQty: number;
  totalDefects: number;
  criticalCount: number;
  majorCount: number;
  minorCount: number;
  rftPct: number;
  notes: string;
  defects: LoggedDefect[];
  photos: EvidencePhoto[];
  reminders?: Array<{ id: string; byName: string; message: string; at: string }>;
  createdBy: string;
  createdBySnap: ActorSnapshot;
  createdAt: string;
  updatedBy?: string | null;
  updatedAt: string;
  editHistory: EditHistoryEntry[];
  isSuspiciousEdit: boolean;
  isDeleted: boolean;
}

export interface CfaInspection {
  id: string;
  docNo: string;
  clientUuid: string;
  inspectionDate: string;
  poNumber: string;
  soNumber: string;
  styleCode: string;
  customerName: string;
  workshopId: string;
  lineId: string;
  lotSize: number;
  inspectionMethod: CfaMethod;
  orderType: CfaOrderType;
  aqlMajor: number;
  aqlMinor: number;
  codeLetter: string;
  sampleSize: number;
  criticalAc: number;
  criticalRe: number;
  majorAc: number;
  majorRe: number;
  minorAc: number;
  minorRe: number;
  actualCheckedQty: number;
  criticalCount: number;
  majorCount: number;
  minorCount: number;
  result: CfaResult;
  notes: string;
  defects: LoggedDefect[];
  photos: EvidencePhoto[];
  createdBy: string;
  createdBySnap: ActorSnapshot;
  createdAt: string;
  updatedBy?: string | null;
  updatedAt: string;
  editHistory: EditHistoryEntry[];
  isSuspiciousEdit: boolean;
  isDeleted: boolean;
}

export interface QualityClaim {
  id: string;
  claimNo: string;
  claimYear: number;
  poNumber: string;
  styleCode: string;
  customerName: string;
  responsibleWorkshopId: string;
  defectSummary: string;
  amountUsd: number;
  exchangeRateVnd: number;
  amountVnd: number;
  status: ClaimStatus;
  rootCause4m1e: string;
  capaAction: string;
  dueDate?: string | null;
  createdBy: string;
  createdBySnap: ActorSnapshot;
  createdAt: string;
  updatedBy?: string | null;
  updatedAt: string;
  editHistory: EditHistoryEntry[];
}

export interface CapItem {
  id: string;
  capNo: string;
  weekNo: number;
  monthNo: number;
  yearNo: number;
  workshopId: string;
  lineName: string;
  styleCode: string;
  issueTitle: string;
  analysis: string;
  improvement: string;
  beforePhotoUrl?: string | null;
  afterPhotoUrl?: string | null;
  targetDate: string;
  personInCharge: string;
  inspectorName: string;
  status: CapStatus;
  createdBy: string;
  createdBySnap: ActorSnapshot;
  createdAt: string;
  updatedAt: string;
  editHistory: EditHistoryEntry[];
}

export interface RecycleRecord {
  id: string;
  recordDate: string;
  weekNo: number;
  monthNo: number;
  yearNo: number;
  workshopId: string;
  styleCode: string;
  poNumber: string;
  issueSummary: string;
  inspectedQty: number;
  reworkQty: number;
  causeType: RecycleCause;
  source: RecycleSource;
  handleMethod: string;
  createdBy: string;
  createdBySnap: ActorSnapshot;
  createdAt: string;
}

export interface LabTestRecord {
  id: string;
  reportNo: string;
  testDate: string;
  weekNo: number;
  monthNo: number;
  yearNo: number;
  facility: LabFacilityCode;
  testType: LabTestType;
  taskCategory?: LabTaskCategory;
  brand?: LabBrand;
  materialName?: string;
  specDecision?: "NEED_TEST" | "REUSE" | null;
  retestRound?: number;
  parentTestId?: string | null;
  isFinalPass?: boolean;
  cdResult?: "PASS" | "FAIL" | "N/A";
  pbResult?: "PASS" | "FAIL" | "N/A";
  slipResult?: "PASS" | "FAIL" | "N/A";
  skuCount?: number;
  cutQty?: number;
  testedByName?: string;
  attachmentName?: string | null;
  attachmentUrl?: string | null;
  styleCode: string;
  colorway: string;
  poNumber: string;
  samplesTested: number;
  samplesFailed: number;
  result: CfaResult;
  conditionSummary: string;
  testerName: string;
  photoUrl?: string | null;
  createdBy: string;
  createdBySnap: ActorSnapshot;
  createdAt: string;
}

export interface SmartAlert {
  id: string;
  alertType: AlertType;
  severity: AlertSeverity;
  workshopId?: string | null;
  lineId?: string | null;
  stageId?: string | null;
  defectCodeId?: string | null;
  message: string;
  isResolved: boolean;
  resolvedBy?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  entityType: "QC" | "CFA" | "CRITICAL" | "CLAIM" | "CAP" | "RECYCLE" | "LAB" | "USER" | "MASTER" | "AUTH" | "SETTING" | "EXPORT" | "REMINDER";
  entityId: string;
  action:
    | "CREATE"
    | "UPDATE"
    | "SOFT_DELETE"
    | "LOGIN"
    | "LOGOUT"
    | "AUTO_LOGOUT"
    | "UPLOAD_PHOTO"
    | "REMIND"
    | "RETEST"
    | "EXPORT"
    | "RESOLVE"
    | "CHANGE_PASSWORD"
    | "RESET_PASSWORD"
    | "REVEAL_PASSWORD";
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  beforeData?: unknown;
  afterData?: unknown;
  reason: string;
  createdAt: string;
}

export interface ChainAuditRating {
  code: string;
  name: string;
  target: string;
  result: string;
  level: "A" | "B" | "C" | "D" | "NA";
  note?: string;
}

export interface MasterDataBundle {
  workshops: Workshop[];
  lines: Line[];
  stages: Stage[];
  defectCategories: DefectCategory[];
  defectCodes: DefectCode[];
  exchangeRateVnd: number;
  chainKpis?: {
    blockRateSewingInputTarget: number;
    blockRateLastingTarget: number;
    ovCustomerScore: number;
    ovTarget: number;
    nqcCount: number;
    auditRatings: ChainAuditRating[];
  };
}

export interface DashboardFilter {
  fromDate?: string;
  toDate?: string;
  period?: "WEEK" | "MONTH" | "YEAR" | "CUSTOM";
  workshopId?: string;
  lineId?: string;
  stageId?: string;
  styleCode?: string;
}

export interface Ai4m1eAnalysis {
  generatedAt: string;
  source: "gemini" | "analytical-fallback";
  model: string;
  executiveSummary: string;
  keyTrends: string[];
  rootCause4M1E: {
    man: string;
    machine: string;
    material: string;
    method: string;
    environment: string;
  };
  immediateActions: Array<{
    priority: "CAO" | "TRUNG BÌNH";
    action: string;
    owner: string;
    deadline: string;
  }>;
  riskAlerts: string[];
}

// Official work hour slots from "CÁC LỖI VÀ MÃ LỖI MỚI NHẤT.xlsx"
export const WORK_HOUR_SLOTS = [
  "06:30-07:30",
  "08:30-09:30",
  "10:30-11:30",
  "12:30-13:30",
  "14:30-15:30",
  "16:30-17:30 (Tăng ca)",
] as const;

export const LAB_FACILITY_LABELS: Record<LabFacilityCode, string> = {
  LAB_31: "Lab Mẫu 3.1 Testing",
  LAB_32: "Lab Mẫu 3.2 Testing",
  LAB_T2_TECH: "Lab T2 Công nghệ",
  LAB_T34_PROD: "Lab T3–T4 Sản xuất",
};

export const LAB_TEST_TYPE_LABELS: Record<LabTestType, string> = {
  BONDING: "Bonding (Kéo bám keo)",
  PHYSICAL: "Cơ lý (Physical)",
  SAFETY: "An toàn (Safety Test)",
  COLOR_FASTNESS: "Độ bền màu",
  ABRASION: "Mài mòn / Gập uốn",
};

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: "Quản lý Hệ thống (Admin)",
  DIRECTOR: "PGĐ Quản lý Chất lượng",
  LAB_MANAGER: "Trưởng phòng LAB Test",
  CLAIMS_MANAGER: "Claims & Kiểm soát Đầu vào",
  QA: "Nhân viên QA",
  QA_LAB: "Nhân viên LAB Test",
};

export const UNIT_LABELS: Record<InspectionUnit, string> = {
  DOI: "Đôi",
  CHIEC: "Chiếc",
  CHI_TIET: "Chi tiết",
  TAM: "Tấm",
  MET: "Mét / Yard",
};

export const TASK_SCOPE_LABELS: Record<TaskScope, string> = {
  ADMIN_ALL: "Quản trị toàn hệ thống + Audit Log đầy đủ",
  DIRECTOR_VIEW: "Toàn quyền xem điều hành (Read-only)",
  LAB_MANAGER: "Quản lý & xem toàn bộ 4 phòng LAB",
  CLAIMS_AND_INPUT_REVIEW: "Claims khách hàng + Xem & nhắc nhở QA Đầu vào (Oai/Điệp/Hiền)",
  QA_DIEP_STOCK: "QA Đầu vào Stock: Chặt / In / Ép / Thêu (Gia công, NM, Nosew)",
  QA_HIEN_CFM: "QA Đầu vào: Kiểm tra giày CFM",
  QA_OAI_MATERIAL: "QA Đầu vào: Vật tư Da / PU / Mesh (So màu, cấp độ, % dùng được)",
  QA_THOA_SAMPLE: "QA Mẫu: May / Gò / Đế / Thành phẩm + CFA AQL",
  LAB_TAN_CUT: "LAB Cắt vật tư (CAT · Merrell · Saucony)",
  LAB_HAI_MERRELL: "LAB Spec Merrell (Cần test / Dùng lại)",
  LAB_HANG_CAT_SAUCONY: "LAB Spec CAT & Saucony (Cần test / Dùng lại)",
  LAB_LONG_PROP65: "LAB Prop 65 (Cd / Pb — 3.2, có Retest)",
  LAB_UYEN_31_SLIP: "LAB 3.1 & Slip Test (Test trượt, có Retest)",
  LAB_HIEU_SKU: "LAB Thực hiện Test (Cập nhật SKU & Material)",
  LAB_HA_COMPOUND_34: "LAB Compounds 3.1 & Đế nhập kho 3.4 (có Retest)",
};

export const LAB_BRAND_LABELS: Record<LabBrand, string> = {
  CAT: "CAT",
  MERRELL: "Merrell",
  SAUCONY: "Saucony",
  OTHER: "Hãng khác",
};

// Official 35 LAB test failure codes imported from "TBS-QA/mã lỗi phòng lab.xlsx"
export const LAB_FAILURE_CODES: Array<{ code: string; name: string }> = [
  { code: "WTM260", name: "Biến vàng (Phenolic Yellowing)" },
  { code: "WTM167", name: "Sờn màu (Crock fastness)" },
  { code: "WTM335", name: "Lem màu đa sợi (Water fastness)" },
  { code: "WTM34", name: "Liệu gập nước (Maeser water)" },
  { code: "WTM305", name: "Hút nước (Non wicking)" },
  { code: "WTM30", name: "Lực xé (Tear strength)" },
  { code: "WTM29", name: "Sức căng (Breaking strength)" },
  { code: "WTM33", name: "Lực kim (Needle holding strength)" },
  { code: "WTM162", name: "Lực xé (Baumann tear)" },
  { code: "WTM43", name: "Sức căng (Tensile strength)" },
  { code: "WTM25", name: "Gập liệu (Vamp flex)" },
  { code: "WTM25/344", name: "Gập sau Hydrolysis (Vamp Flex after hydrolysis)" },
  { code: "WTM31", name: "Mài mòn (Martindale abrasion)" },
  { code: "WTM8", name: "Ma sát lớp phủ lấp lánh (Rub fastness)" },
  { code: "WTM106", name: "Sức căng (Breaking strength)" },
  { code: "WTM94", name: "Sức căng (Breaking load)" },
  { code: "WTM154", name: "Mài mòn dây (Lace abrasion)" },
  { code: "WTM175", name: "Đầu tag (Tag retention)" },
  { code: "WTM410", name: "Bám dính (Coating adhesion)" },
  { code: "WTM137", name: "Sức căng (Breaking strength)" },
  { code: "WTM218", name: "Xé rách (Tear Strength)" },
  { code: "WTM74", name: "Sức căng (Breaking strength)" },
  { code: "ST-09", name: "Kháng nén (Compression set)" },
  { code: "WH-02", name: "Co rút (Shrinkage or Expansion)" },
  { code: "WTM65", name: "Xé lốc (Split tear strength)" },
  { code: "ST-08", name: "Bật nảy (Resilience)" },
  { code: "WTM134", name: "Tỷ trọng (Density)" },
  { code: "WTM205", name: "Độ cứng (Hardness)" },
  { code: "WTM344", name: "Hydrolysis (Blooming)" },
  { code: "WTM144", name: "Test trượt (Slip resistance)" },
  { code: "WTM281", name: "Bonding (Test keo)" },
  { code: "PULLING", name: "Pulling Mũ" },
  { code: "WTM92", name: "Gập giày (Whole shoe flex)" },
  { code: "WTS77-1", name: "Gập nước giày (Waterproof footwear)" },
  { code: "WTM409-1", name: "Test lão hóa (Ageing)" },
];

export const SEVERITY_LABELS: Record<DefectSeverity, string> = {
  MINOR: "Nhẹ (Minor)",
  MAJOR: "Nặng (Major)",
  CRITICAL: "Nghiêm trọng (Critical)",
};

export const SAMPLE_ROUND_LABELS: Record<SampleRound, string> = {
  PROTO: "Proto Sample",
  SMS: "SMS (Salesman)",
  FIT: "Fit Sample",
  CONFIRM: "Confirm Sample",
  PP: "PP (Pre-Production)",
  OTHER: "Mẫu khác",
};
