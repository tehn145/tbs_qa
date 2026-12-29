export type UserRole = "ADMIN" | "DIRECTOR" | "LAB_MANAGER" | "CLAIMS_MANAGER" | "QA" | "QA_LAB" | "SOURCING_VIEWER";

export type GuestViewKey =
  | "OVERVIEW"
  | "DASHBOARD"
  | "RFT_REALTIME"
  | "SIX_SIGMA"
  | "RECORDS_OAI"
  | "RECORDS_ALL"
  | "RECORDS_CFA"
  | "LAB_FLOW"
  | "PROP65_RSL"
  | "CLAIMS"
  | "CAP"
  | "RECYCLING"
  | "CRITICAL_POINTS"
  | "REPORTS"
  | "CFA_ANALYTICS"
  | "VENDOR_QUALITY";

export interface GuestViewOption {
  key: GuestViewKey;
  label: string;
  shortLabel: string;
  desc: string;
  group: string;
  href: string;
}

export const GUEST_VIEW_OPTIONS: GuestViewOption[] = [
  { key: "OVERVIEW", label: "Giới thiệu & Mục tiêu 2027", shortLabel: "Giới thiệu", desc: "Trang giới thiệu, tiêu chuẩn RSL mới & đánh giá khách hàng", group: "Tổng quan & Biểu đồ", href: "/overview" },
  { key: "DASHBOARD", label: "Dashboard Điều hành", shortLabel: "Dashboard", desc: "KPI tổng thể QA/LAB, Pareto lỗi & xu hướng RFT", group: "Tổng quan & Biểu đồ", href: "/dashboard" },
  { key: "RFT_REALTIME", label: "RFT Phân xưởng", shortLabel: "RFT", desc: "Theo dõi RFT từng phân xưởng / tổ theo ngày", group: "Tổng quan & Biểu đồ", href: "/rft-realtime" },
  { key: "SIX_SIGMA", label: "Phân tích 6 Sigma", shortLabel: "6 Sigma", desc: "Biểu đồ năng lực chất lượng & chỉ số lỗi", group: "Tổng quan & Biểu đồ", href: "/six-sigma" },
  { key: "RECORDS_OAI", label: "Phiếu kiểm Vật tư (Anh Oai)", shortLabel: "Vật tư Oai", desc: "Chỉ xem phiếu vật tư Da/PU/Mesh của anh Oai (tách OK / Lỗi)", group: "Kho Phiếu kiểm", href: "/records" },
  { key: "RECORDS_ALL", label: "Phiếu kiểm QA (Tất cả)", shortLabel: "Phiếu QA", desc: "Xem toàn bộ phiếu QA (Oai · Điệp · Hiền · Thoa)", group: "Kho Phiếu kiểm", href: "/records" },
  { key: "RECORDS_CFA", label: "Phiếu kiểm hàng CFA (AQL)", shortLabel: "Phiếu CFA", desc: "Xem tab Phiếu CFA kiểm hàng xuất AQL", group: "Kho Phiếu kiểm", href: "/records" },
  { key: "LAB_FLOW", label: "Phòng LAB (3.1 & 3.2)", shortLabel: "LAB 3.1/3.2", desc: "Xem tiến độ, kết quả PASS/FAIL & Retest phòng LAB", group: "Phòng LAB & Tuân thủ", href: "/lab" },
  { key: "PROP65_RSL", label: "Prop 65 · RSL · Cắt liệu", shortLabel: "Prop 65/RSL", desc: "Xem thống kê báo cáo Prop 65, RSL & cắt liệu (Tân)", group: "Phòng LAB & Tuân thủ", href: "/prop65-rsl" },
  { key: "CLAIMS", label: "Claim khách hàng", shortLabel: "Claims", desc: "Xem danh sách QIR / TBS No & biểu đồ khiếu nại", group: "Nghiệp vụ & Báo cáo", href: "/claims" },
  { key: "CAP", label: "Quản lý CAP", shortLabel: "CAP", desc: "Xem danh sách hành động khắc phục CAP", group: "Nghiệp vụ & Báo cáo", href: "/cap" },
  { key: "RECYCLING", label: "Tổng hợp Tái chế", shortLabel: "Tái chế", desc: "Xem số liệu tái chế / Block Rate", group: "Nghiệp vụ & Báo cáo", href: "/recycling" },
  { key: "CRITICAL_POINTS", label: "Trọng điểm mã giày", shortLabel: "Trọng điểm", desc: "Xem các lưu ý trọng điểm theo mã giày", group: "Nghiệp vụ & Báo cáo", href: "/critical-points" },
  { key: "REPORTS", label: "Báo cáo tổng hợp (Excel)", shortLabel: "Báo cáo", desc: "Xem & xuất báo cáo tổng hợp Ngày / Tuần / Tháng", group: "Nghiệp vụ & Báo cáo", href: "/reports" },
  { key: "CFA_ANALYTICS", label: "Phân tích kiểm hàng CFA", shortLabel: "PT CFA", desc: "Xem biểu đồ phân tích tỷ lệ đạt/lỗi kiểm hàng", group: "Nghiệp vụ & Báo cáo", href: "/cfa-analytics" },
  { key: "VENDOR_QUALITY", label: "Đánh giá Nhà cung ứng (NCU)", shortLabel: "Đánh giá NCU", desc: "Bảng xếp hạng A/B/C/D, FPY%, lỗi LAB & xu hướng NCU", group: "Phòng LAB & Tuân thủ", href: "/vendors" },
];

export const GUEST_VIEW_KEY_SET = new Set<string>(GUEST_VIEW_OPTIONS.map((o) => o.key));

export type TaskScope =
  | "ADMIN_ALL"
  | "DIRECTOR_VIEW"
  | "LAB_MANAGER"
  | "CLAIMS_AND_INPUT_REVIEW"
  | "SOURCING_OAI_VIEWER"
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
export type LabFacilityCode = "LAB_31" | "LAB_32";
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
  isGuest?: boolean;
  guestAllowedViews?: GuestViewKey[];
  permissionsCustomizedAt?: string | null;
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
  isGuest?: boolean;
  guestAllowedViews?: GuestViewKey[];
  permissionsCustomizedAt?: string | null;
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

export type LabSpecTestType = "COLOR" | "COMPLETE" | "REUSE";
export type LabWorkflowStage =
  | "WAITING_CUT"
  | "READY_FOR_TEST"
  | "TESTING"
  | "TESTED_PENDING_RESULT"
  | "COMPLETED"
  | "FAIL_WAIT_RETEST";
export type LabTestStage = "FIRST_TEST" | "RETEST";
export type LabResultValue = "PASS" | "FAIL" | "PENDING";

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
  styleCode: string; // Mã Stock (mã giày)
  patternName?: string; // Tên mã giày (Pattern Name)
  zoneName?: string; // Khu: Đầu vào / Chặt / In / Ép / Thêu / Giày CFM (Conform) / Mũ / Đế / Gò / Thành phẩm
  processStageText?: string; // Công đoạn do user tự nhập (VD: In nhà máy, Ép gia công, Ép Nosew...)
  sampleRound: SampleRound;
  workHourSlot: string; // Sáng | Chiều | Tăng ca
  unit?: InspectionUnit;
  processMode?: string; // e.g., "Gia công", "Nhà máy", "Nosew"
  subTask?: string;     // e.g., "Chặt", "In", "Ép", "Thêu", "Giày CFM (Conform)", "Da", "PU", "Mesh"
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
  tbsNo?: string;
  shipToCountry?: string;
  sapNo?: string;
  itemNo?: string;
  sku?: string;
  upperColor?: string;
  lotQty?: number;
  claimQty?: number;
  bGradeQty?: number;
  cGradeQty?: number;
  sewingLine?: string;
  lastingLine?: string;
  inspectionDate?: string;
  shipDate?: string;
  claimDate?: string;
  isDismissed?: boolean;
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
  specTestType?: LabSpecTestType | null; // COLOR (liệu nhắc lại khác màu) | COMPLETE (liệu mới) | REUSE (dùng lại)
  workflowStage?: LabWorkflowStage;
  testStage?: LabTestStage; // FIRST_TEST | RETEST
  brand?: LabBrand;
  developmentTeam?: string; // e.g. 62093 TBS CAT PD Team
  requestedLevel?: string;  // e.g. 4 - Adult Casual
  materialName?: string;
  pdName?: string;
  vendor?: string;
  application?: string;
  materialType?: string; // new material | new color | new color/share | existing | existing/share
  submissionNo?: string;
  season?: string;
  outsoleCode?: string;
  moldCode?: string;
  soleType?: string; // IP | RB | Compound | Print
  lotDate?: string;
  hardnessSpec?: string;
  reinforcement?: string;
  actualValue?: string;
  failureCode?: string;
  specDecision?: "NEED_TEST" | "REUSE" | null;
  retestRound?: number;
  parentTestId?: string | null;
  isFinalPass?: boolean;
  // Long — Prop 65 (Cd/Pb) & 3.2 full testing columns
  collectionName?: string;
  groupName?: string;
  rangeName?: string;
  receivedDate?: string;
  waitingReleaseDate?: string;
  finishedDate?: string;
  resendDate?: string;
  cdResult?: "PASS" | "FAIL" | "N/A";
  pbResult?: "PASS" | "FAIL" | "N/A";
  slipResult?: "PASS" | "FAIL" | "N/A";
  bondingResult?: string;
  flexingResult?: string;
  wpFlexingResult?: string;
  washingResult?: string;
  centrifugeResult?: string;
  uvResult?: string;
  borrowSampleNote?: string;
  // Pipeline actor tracking
  skuCount?: number;
  cutQty?: number;
  cutByName?: string;
  cutDate?: string;
  testedByName?: string;
  testedDate?: string;
  resultByName?: string;
  attachmentName?: string | null;
  attachmentUrl?: string | null;
  styleCode: string; // Stock / SKU / LAB ID
  colorway: string;
  poNumber: string;
  samplesTested: number;
  samplesFailed: number;
  result: LabResultValue;
  conditionSummary: string;
  testerName: string;
  photoUrl?: string | null;
  createdBy: string;
  createdBySnap: ActorSnapshot;
  createdAt: string;
  updatedAt?: string;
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
    | "DELETE"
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
  week?: string;
}

export interface Ai4m1eAnalysis {
  generatedAt: string;
  source: "groq" | "gemini" | "analytical-fallback";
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

// Simplified 3 official work shift slots requested for TBS Sample Center
export const WORK_HOUR_SLOTS = ["Sáng", "Chiều", "Tăng ca"] as const;

export const QA_ZONES = [
  "Đầu vào",
  "Chặt",
  "In",
  "Ép",
  "Thêu",
  "Giày CFM (Conform)",
  "Mũ",
  "Đế",
  "Gò",
  "Thành phẩm",
] as const;

export const QA_PROCESS_SUGGESTIONS = [
  "In nhà máy",
  "In gia công",
  "Ép nhà máy",
  "Ép gia công",
  "Ép Nosew",
  "Chặt",
  "Lạng",
  "Cán dán",
  "Thêu",
  "Kiểm giày CFM (Conform)",
  "Kiểm vật tư Da / PU / Mesh",
  "May mũ",
  "Đế Bonding",
  "Gò",
  "Thành phẩm",
] as const;

export const LAB_SPEC_TEST_LABELS: Record<LabSpecTestType, string> = {
  COLOR: "Test Color (Liệu nhắc lại khác màu)",
  COMPLETE: "Test Complete (Liệu mới hoàn toàn)",
  REUSE: "Dùng lại (Đã có ID / Share)",
};

export const LAB_WORKFLOW_LABELS: Record<LabWorkflowStage, string> = {
  WAITING_CUT: "Chờ Hiệu nhận test",
  READY_FOR_TEST: "Chờ Hiệu tiến hành test",
  TESTING: "Hiệu đang tiến hành test",
  TESTED_PENDING_RESULT: "Đã test xong — Chờ nhập KQ",
  COMPLETED: "Hoàn thành",
  FAIL_WAIT_RETEST: "FAIL — Chờ Retest",
};

export const LAB_TEST_STAGE_LABELS: Record<LabTestStage, string> = {
  FIRST_TEST: "Test lần đầu",
  RETEST: "Retest",
};

export const LAB_FACILITY_LABELS: Record<LabFacilityCode, string> = {
  LAB_31: "Lab Mẫu 3.1 Testing",
  LAB_32: "Lab Mẫu 3.2 Testing",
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
  SOURCING_VIEWER: "Đội Sourcing (Chỉ xem Anh Oai)",
};

export const UNIT_LABELS: Record<InspectionUnit, string> = {
  DOI: "Đôi",
  CHIEC: "Chiếc",
  CHI_TIET: "Chi tiết",
  TAM: "Tấm",
  MET: "Feet",
};

export const TASK_SCOPE_LABELS: Record<TaskScope, string> = {
  ADMIN_ALL: "Quản trị toàn hệ thống + Audit Log đầy đủ",
  DIRECTOR_VIEW: "Toàn quyền xem điều hành (Read-only)",
  LAB_MANAGER: "Quản lý & xem toàn bộ Phòng LAB (3.1 & 3.2)",
  CLAIMS_AND_INPUT_REVIEW: "Claims khách hàng & Quản lý/Nhắc nhở QA (Oai · Điệp · Hiền)",
  SOURCING_OAI_VIEWER: "Khách chỉ xem phiếu kiểm vật tư (Anh Oai): tách Phiếu OK & Phiếu lỗi",
  QA_DIEP_STOCK: "QA Chi tiết (Điệp): Chặt · In · Ép · Thêu theo mã giày",
  QA_HIEN_CFM: "QA Giày CFM — Conform (Hiền): Mã lỗi E01–E09",
  QA_OAI_MATERIAL: "QA Vật tư đầu vào (Oai): Da / PU / Mesh (So màu · Cấp độ · % xài được)",
  QA_THOA_SAMPLE: "QA Mẫu (Thoa): Mũ / May / Đế / Gò / Thành phẩm + CFA AQL & Tái chế",
  LAB_TAN_CUT: "Hỗ trợ cắt liệu LAB (tùy chọn, ngoài luồng 3 bước)",
  LAB_HAI_MERRELL: "LAB Spec Merrell: Test Color / Complete → Chuyển thẳng Hiệu test",
  LAB_HANG_CAT_SAUCONY: "LAB Spec CAT & Merrell: Test Color / Complete → Chuyển thẳng Hiệu test",
  LAB_LONG_PROP65: "LAB Nhập kết quả 3.2 & Prop 65 (Cd / Pb · Retest)",
  LAB_UYEN_31_SLIP: "LAB Nhập kết quả 3.1 & Slip Test (Retest)",
  LAB_HIEU_SKU: "LAB Thực hiện Test (Nhận từ Hải/Hằng → Chờ nhập KQ)",
  LAB_HA_COMPOUND_34: "LAB Nhập kết quả Compounds 3.1 · Đế kho 3.4 · In Ép (Retest)",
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

export type VendorGrade = "A" | "B" | "C" | "D";

export interface VendorQualityStat {
  key: string;
  name: string;
  isInternal: boolean;
  total: number;
  devFails: number;
  openDevFails: number;
  prodTotal: number;
  plmTotal: number;
  pass1: number;
  override1: number;
  fail1: number;
  reject1: number;
  finalFail: number;
  retest: number;
  testedCount: number;
  fpyPct: number;
  finalFailRatePct: number;
  retestRatePct: number;
  avgLeadDays: number | null;
  score: number;
  grade: VendorGrade;
  topCodes: Array<{ code: string; count: number }>;
  materialTypes: string[];
  lastDate?: string;
}

export interface VendorMonthlyTrend {
  month: number;
  label: string;
  devFail: number;
  prodPass: number;
  prodFail: number;
  prodReject: number;
  prodOverride: number;
  plmPass: number;
  plmFail: number;
  plmReject: number;
  plmOverride: number;
}

export interface VendorQualityReport {
  updatedAt: string;
  updatedBy: string;
  sourceFileName: string;
  year: number;
  formatDetected: "MULTI_SHEET_2026" | "STANDARD_TEMPLATE";
  summary: {
    totalRows: number;
    devFailRows: number;
    openDevFails: number;
    prodRows: number;
    plmRows: number;
    externalVendors: number;
    internalBuckets: number;
    pass1: number;
    override1: number;
    fail1: number;
    reject1: number;
    finalFail: number;
    retestCount: number;
    overallFpyPct: number;
    avgLeadDays: number | null;
    gradeCounts: Record<VendorGrade, number>;
  };
  monthlyTrend: VendorMonthlyTrend[];
  topFailCodes: Array<{ code: string; count: number }>;
  vendors: VendorQualityStat[];
}

export interface WeeklyRecurringDefect {
  key: string;
  code: string;
  name: string;
  severity: DefectSeverity;
  ticketCount: number;
  dayCount: number;
  totalQty: number;
  dates: string[];
  styles: string[];
  workshops: string[];
  inspectors: string[];
  status: "CRITICAL_REPEAT" | "WARNING_REPEAT" | "SINGLE";
  recommendation: string;
}

export interface WeeklyLabRecurringDefect {
  code: string;
  count: number;
  dayCount: number;
  brands: string[];
  vendors: string[];
  styles: string[];
}
