export type UserRole = "ADMIN" | "DIRECTOR" | "CLAIMS_MANAGER" | "QA" | "QA_LAB";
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
export type AlertType = "RFT_DROP" | "REPEAT_DEFECT_3X" | "CFA_FAIL" | "SUSPICIOUS_EDIT" | "LAB_FAIL" | "KPI_BREACH";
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
  entityType: "QC" | "CFA" | "CRITICAL" | "CLAIM" | "CAP" | "RECYCLE" | "LAB" | "USER" | "MASTER" | "AUTH" | "SETTING" | "EXPORT";
  entityId: string;
  action:
    | "CREATE"
    | "UPDATE"
    | "SOFT_DELETE"
    | "LOGIN"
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
  CLAIMS_MANAGER: "TP HTQLCL (Claims)",
  QA: "Nhân viên QA",
  QA_LAB: "Nhân viên LAB Test",
};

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
