import fs from "fs";
import path from "path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_USER_PASSWORD, decryptPasswordForAdmin } from "@/lib/auth";
import { createSeedState, type QmsDatabaseState } from "./seed-data";
import { isGDriveConfigured, uploadBackupToGDrive } from "./gdrive";
import type { ActorSnapshot, AuditLogEntry, QcInspection, SmartAlert } from "@/types/qms";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "tbs-qms-local-v2.json");
const CLOUD_STATE_ID = "tbs-qms-v2";
const CLOUD_TTL_MS = 60_000; // Check tiny updated_at metadata at most once per minute (saves >98% egress!)

declare global {
  // eslint-disable-next-line no-var
  var __tbsQmsMemoryStoreV2: QmsDatabaseState | undefined;
  // eslint-disable-next-line no-var
  var __tbsQmsCloudLoadedAt: number | undefined;
  // eslint-disable-next-line no-var
  var __tbsQmsCloudUpdatedAt: string | undefined;
  // eslint-disable-next-line no-var
  var __tbsQmsCloudLoadPromise: Promise<void> | undefined;
  // eslint-disable-next-line no-var
  var __tbsQmsCloudWritePromise: Promise<boolean> | undefined;
  // eslint-disable-next-line no-var
  var __tbsQmsLastAutoBackupSlot: string | undefined;
  // eslint-disable-next-line no-var
  var __tbsQmsSupabaseAdmin: SupabaseClient | undefined;
}

export function getVnBackupSlot(nowMs = Date.now()): { slotKey: string; vnDate: string; fileName: string } {
  const vnIso = new Date(nowMs + 7 * 3600_000).toISOString();
  const vnDate = vnIso.slice(0, 10);
  const hh = vnIso.slice(11, 13);
  const mm = Number(vnIso.slice(14, 16)) < 30 ? "00" : "30";
  const slotKey = `${vnDate}_${hh}-${mm}`;
  return { slotKey, vnDate, fileName: `TBS_QMS_auto_${slotKey}.json` };
}

export function getCloudUpdatedAt(): string | undefined {
  return globalThis.__tbsQmsCloudUpdatedAt;
}

export function markAutoBackupSlot(slotKey: string): void {
  globalThis.__tbsQmsLastAutoBackupSlot = slotKey;
}

export async function fetchCloudUpdatedAt(): Promise<string | null> {
  const client = getSupabaseAdmin();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from("qms_app_state")
      .select("updated_at")
      .eq("id", CLOUD_STATE_ID)
      .maybeSingle();
    if (error || !data?.updated_at) return null;
    return String(data.updated_at);
  } catch {
    return null;
  }
}

export function isSupabaseCloudEnabled(): boolean {
  if (process.env.QMS_DATA_MODE === "local") return false;
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

function getSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseCloudEnabled()) return null;
  if (!globalThis.__tbsQmsSupabaseAdmin) {
    globalThis.__tbsQmsSupabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );
  }
  return globalThis.__tbsQmsSupabaseAdmin;
}

export function getDataBackendMode(): "supabase" | "local" {
  const override = process.env.QMS_DATA_MODE;
  if (override === "local") return "local";
  if (isSupabaseCloudEnabled() || (process.env.DATABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_URL)) {
    return "supabase";
  }
  return "local";
}

export function createEmptyMasterState(): QmsDatabaseState {
  const seed = createSeedState();
  return {
    ...seed,
    criticalPoints: [],
    qcInspections: [],
    cfaInspections: [],
    claims: [],
    capItems: [],
    recycleRecords: [],
    labTests: [],
    smartAlerts: [],
    auditLogs: [],
  };
}

export function getDefaultUserPassword(state: QmsDatabaseState): string {
  if (state.defaultPasswordEnc) {
    const decrypted = decryptPasswordForAdmin(state.defaultPasswordEnc);
    if (decrypted && decrypted.length >= 6) return decrypted;
  }
  return DEFAULT_USER_PASSWORD;
}

function applyNonDestructiveMigrations(parsed: QmsDatabaseState): boolean {
  const seed = createSeedState();
  let dirty = false;
  for (const sd of seed.defectCodes) {
    const cur = parsed.defectCodes.find((d) => d.id === sd.id);
    if (!cur) {
      parsed.defectCodes.push(sd);
      dirty = true;
    } else if (cur.name !== sd.name || cur.defaultSeverity !== sd.defaultSeverity) {
      cur.name = sd.name;
      cur.defaultSeverity = sd.defaultSeverity;
      dirty = true;
    }
  }
  for (const sc of seed.defectCategories) {
    const cur = parsed.defectCategories.find((c) => c.id === sc.id);
    if (!cur) {
      parsed.defectCategories.push(sc);
      dirty = true;
    } else if (cur.name !== sc.name || cur.sortOrder !== sc.sortOrder) {
      cur.name = sc.name;
      cur.sortOrder = sc.sortOrder;
      dirty = true;
    }
  }
  // IMPORTANT: Preserve user's passwordHash, passwordEnc, lastLoginAt, isActive,
  // explicitly deleted accounts (deletedUserIds), and Admin-customized permissions!
  const deletedSet = new Set(parsed.deletedUserIds || []);
  for (const su of seed.users) {
    if (deletedSet.has(su.id)) continue;
    const cur = parsed.users.find((u) => u.id === su.id);
    if (cur) {
      if (cur.permissionsCustomizedAt) continue;
      if (
        cur.employeeCode !== su.employeeCode ||
        cur.fullName !== su.fullName ||
        cur.taskScope !== su.taskScope ||
        cur.role !== su.role ||
        cur.title !== su.title ||
        JSON.stringify(cur.workshopIds) !== JSON.stringify(su.workshopIds) ||
        cur.canCfa !== su.canCfa ||
        cur.labAccess !== su.labAccess
      ) {
        cur.employeeCode = su.employeeCode;
        cur.fullName = su.fullName;
        cur.taskScope = su.taskScope;
        cur.role = su.role;
        cur.title = su.title;
        cur.workshopIds = su.workshopIds;
        cur.canCfa = su.canCfa;
        cur.labAccess = su.labAccess;
        dirty = true;
      }
    } else {
      parsed.users.push(su);
      dirty = true;
    }
  }
  // Remap retired T2/T3-T4 lab facilities cleanly & backfill workflow metadata (never re-seed demo rows!)
  for (const lt of parsed.labTests) {
    const facStr = lt.facility as string;
    if (facStr === "LAB_T2_TECH" || facStr === "LAB_T34_PROD") {
      lt.facility = facStr === "LAB_T2_TECH" ? "LAB_31" : "LAB_32";
      dirty = true;
    }
    if (lt.workflowStage === "WAITING_CUT") {
      lt.workflowStage = "READY_FOR_TEST";
      dirty = true;
    }
    if (!lt.workflowStage) {
      lt.workflowStage =
        lt.result === "FAIL" ? "FAIL_WAIT_RETEST" : lt.result === "PENDING" ? "TESTED_PENDING_RESULT" : "COMPLETED";
      dirty = true;
    }
    if (!lt.testStage) {
      lt.testStage = (lt.retestRound || 1) > 1 ? "RETEST" : "FIRST_TEST";
      dirty = true;
    }
  }
  const mapSlot = (s: string): string => {
    if (s === "Sáng" || s === "Chiều" || s === "Tăng ca") return s;
    if (s.startsWith("06:") || s.startsWith("08:") || s.startsWith("10:")) return "Sáng";
    if (s.startsWith("12:") || s.startsWith("14:")) return "Chiều";
    if (s.includes("Tăng ca") || s.startsWith("16:")) return "Tăng ca";
    return "Sáng";
  };
  for (const qc of parsed.qcInspections) {
    const mapped = mapSlot(qc.workHourSlot);
    if (mapped !== qc.workHourSlot) {
      qc.workHourSlot = mapped;
      dirty = true;
    }
    if (!qc.patternName) {
      qc.patternName = qc.styleCode;
      dirty = true;
    }
    if (!qc.zoneName) {
      qc.zoneName =
        qc.createdBy === "u-hien"
          ? "Kiểm giày CFM (Conform)"
          : qc.workshopId === "ws-cut"
          ? "Chặt"
          : qc.workshopId === "ws-print"
          ? "In"
          : qc.workshopId === "ws-stitch"
          ? "Mũ"
          : qc.workshopId === "ws-sole"
          ? "Đế"
          : qc.workshopId === "ws-last"
          ? "Gò"
          : "Đầu vào";
      dirty = true;
    } else if (qc.createdBy === "u-hien" && qc.zoneName === "Đầu vào") {
      qc.zoneName = "Kiểm giày CFM (Conform)";
      dirty = true;
    }
    if (qc.createdBy === "u-hien" && (!qc.processStageText || qc.processStageText === "Đầu vào")) {
      qc.processStageText = "Kiểm giày CFM (Conform)";
      dirty = true;
    }
  }
  return dirty;
}

export async function ensureCloudStoreLoaded(force = false): Promise<void> {
  const client = getSupabaseAdmin();
  if (!client) return;
  const now = Date.now();
  if (
    !force &&
    globalThis.__tbsQmsMemoryStoreV2 &&
    globalThis.__tbsQmsCloudLoadedAt &&
    now - globalThis.__tbsQmsCloudLoadedAt < CLOUD_TTL_MS
  ) {
    return;
  }
  if (globalThis.__tbsQmsCloudLoadPromise) {
    return globalThis.__tbsQmsCloudLoadPromise;
  }

  const p = (async () => {
    try {
      // Step 1: When we already have memory state, check ONLY the tiny `updated_at` timestamp (~40 bytes)
      // instead of re-downloading the entire `state_json` blob (which caused >5.5 GB egress!).
      if (globalThis.__tbsQmsMemoryStoreV2 && globalThis.__tbsQmsCloudUpdatedAt) {
        const { data: meta, error: metaErr } = await client
          .from("qms_app_state")
          .select("updated_at")
          .eq("id", CLOUD_STATE_ID)
          .maybeSingle();
        if (metaErr) {
          globalThis.__tbsQmsCloudLoadedAt = Date.now();
          return;
        }
        if (meta && meta.updated_at && meta.updated_at === globalThis.__tbsQmsCloudUpdatedAt) {
          globalThis.__tbsQmsCloudLoadedAt = Date.now();
          return;
        }
      }

      // Step 2: Fetch full state_json only when cold-starting or updated_at actually changed.
      const { data, error } = await client
        .from("qms_app_state")
        .select("state_json, updated_at")
        .eq("id", CLOUD_STATE_ID)
        .maybeSingle();
      if (error) {
        globalThis.__tbsQmsCloudLoadedAt = Date.now();
        return;
      }
      if (data && data.state_json) {
        const parsed = data.state_json as QmsDatabaseState;
        if (parsed && parsed.version === 2 && Array.isArray(parsed.capItems) && Array.isArray(parsed.labTests)) {
          const dirty = applyNonDestructiveMigrations(parsed);
          globalThis.__tbsQmsMemoryStoreV2 = parsed;
          globalThis.__tbsQmsCloudUpdatedAt = data.updated_at || globalThis.__tbsQmsCloudUpdatedAt;
          globalThis.__tbsQmsCloudLoadedAt = Date.now();
          if (dirty) {
            await flushCloudStore(parsed);
          }
          return;
        }
      }
      // SAFETY GUARD: NEVER automatically overwrite Supabase with an empty state!
      // If the cloud row is missing/corrupt, keep existing in-memory state (or load master-only in RAM only).
      if (!globalThis.__tbsQmsMemoryStoreV2) {
        console.error("[QMS STORE] Supabase qms_app_state row missing or invalid — refusing to overwrite cloud with empty state.");
        globalThis.__tbsQmsMemoryStoreV2 = createEmptyMasterState();
      }
      globalThis.__tbsQmsCloudLoadedAt = Date.now();
    } catch {
      globalThis.__tbsQmsCloudLoadedAt = Date.now();
    } finally {
      globalThis.__tbsQmsCloudLoadPromise = undefined;
    }
  })();

  globalThis.__tbsQmsCloudLoadPromise = p;
  return p;
}

export async function flushCloudStore(state?: QmsDatabaseState): Promise<boolean> {
  const client = getSupabaseAdmin();
  const payload = state || globalThis.__tbsQmsMemoryStoreV2;
  if (!client || !payload) return false;
  try {
    const nextUpdatedAt = new Date().toISOString();
    const { error } = await client.from("qms_app_state").upsert(
      {
        id: CLOUD_STATE_ID,
        state_json: payload,
        updated_at: nextUpdatedAt,
      },
      { onConflict: "id" }
    );
    if (!error) {
      globalThis.__tbsQmsCloudLoadedAt = Date.now();
      globalThis.__tbsQmsCloudUpdatedAt = nextUpdatedAt;
      // Passive non-blocking 30-minute slot backup to Google Drive 5 TB (at most once per 30-min VN slot)
      if (isGDriveConfigured()) {
        const slot = getVnBackupSlot();
        if (globalThis.__tbsQmsLastAutoBackupSlot !== slot.slotKey) {
          globalThis.__tbsQmsLastAutoBackupSlot = slot.slotKey;
          void uploadBackupToGDrive(slot.fileName, JSON.stringify(payload), { overwrite: true })
            .then((res) => {
              if (!res.ok) globalThis.__tbsQmsLastAutoBackupSlot = undefined;
            })
            .catch(() => {
              globalThis.__tbsQmsLastAutoBackupSlot = undefined;
            });
        }
      }
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function readStore(): QmsDatabaseState {
  if (globalThis.__tbsQmsMemoryStoreV2 && globalThis.__tbsQmsMemoryStoreV2.version === 2) {
    return globalThis.__tbsQmsMemoryStoreV2;
  }

  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, "utf8");
      const parsed = JSON.parse(raw) as QmsDatabaseState;
      if (parsed && parsed.version === 2 && Array.isArray(parsed.capItems) && Array.isArray(parsed.labTests)) {
        const dirty = applyNonDestructiveMigrations(parsed);
        globalThis.__tbsQmsMemoryStoreV2 = parsed;
        if (dirty) persistStore(parsed);
        return parsed;
      }
    }
  } catch {
    // Readonly FS fallback
  }

  const initial = createEmptyMasterState();
  globalThis.__tbsQmsMemoryStoreV2 = initial;
  persistStore(initial);
  return initial;
}

export async function waitForCloudFlush(): Promise<void> {
  if (globalThis.__tbsQmsCloudWritePromise) {
    await globalThis.__tbsQmsCloudWritePromise;
  }
}

export function persistStore(state: QmsDatabaseState): void {
  globalThis.__tbsQmsMemoryStoreV2 = state;
  globalThis.__tbsQmsCloudLoadedAt = Date.now();
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(state, null, 2), "utf8");
  } catch {
    // Graceful no-op on serverless read-only filesystem
  }
  if (isSupabaseCloudEnabled()) {
    globalThis.__tbsQmsCloudWritePromise = flushCloudStore(state);
  }
}

export function appendAuditLog(
  state: QmsDatabaseState,
  entry: Omit<AuditLogEntry, "id" | "createdAt">
): void {
  state.auditLogs.unshift({
    ...entry,
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  });
  if (state.auditLogs.length > 800) {
    state.auditLogs = state.auditLogs.slice(0, 800);
  }
}

export function evaluateSmartAlertsForQc(state: QmsDatabaseState, record: QcInspection): void {
  const ws = state.workshops.find((w) => w.id === record.workshopId);
  const ln = state.lines.find((l) => l.id === record.lineId);

  if (ws && record.checkedQty >= 10 && record.rftPct < ws.rftWarningPct) {
    const alert: SmartAlert = {
      id: `al_${Date.now()}_rft`,
      alertType: "KPI_BREACH",
      severity: record.rftPct < ws.rftWarningPct - 3 ? "CRITICAL" : "WARNING",
      workshopId: ws.id,
      lineId: record.lineId,
      stageId: record.stageId,
      message: `Vượt KPI chuỗi: ${ws.name} / ${ln?.name ?? ""} có RFT ${record.rftPct}% (Mục tiêu ≥ ${ws.rftTargetPct}%, tỉ lệ lỗi ≤ ${ws.defectTargetPct}%) ở phiếu ${record.docNo}.`,
      isResolved: false,
      createdAt: new Date().toISOString(),
    };
    state.smartAlerts.unshift(alert);
  }

  const recentSameStage = state.qcInspections
    .filter((q) => !q.isDeleted && q.workshopId === record.workshopId && q.stageId === record.stageId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 3);

  if (recentSameStage.length === 3) {
    for (const def of record.defects) {
      const repeatedInAll3 = recentSameStage.every((q) =>
        q.defects.some((d) => d.defectCodeId === def.defectCodeId && d.qty > 0)
      );
      if (repeatedInAll3) {
        const existsRecent = state.smartAlerts.some(
          (a) =>
            !a.isResolved &&
            a.alertType === "REPEAT_DEFECT_3X" &&
            a.stageId === record.stageId &&
            a.defectCodeId === def.defectCodeId
        );
        if (!existsRecent) {
          state.smartAlerts.unshift({
            id: `al_${Date.now()}_rep_${def.code}`,
            alertType: "REPEAT_DEFECT_3X",
            severity: "WARNING",
            workshopId: record.workshopId,
            lineId: record.lineId,
            stageId: record.stageId,
            defectCodeId: def.defectCodeId,
            message: `Lỗi lặp 3 lần liên tiếp: [${def.code}] ${def.name} tại ${ws?.name ?? ""} / ${ln?.name ?? ""}.`,
            isResolved: false,
            createdAt: new Date().toISOString(),
          });
        }
      }
    }
  }
}

export function nextDocNo(prefix: "QC" | "QA" | "CFA" | "CAP" | "LAB", ymd: string, existingDocs: { docNo?: string; capNo?: string; reportNo?: string }[]): string {
  const cleanDate = ymd.replace(/-/g, "");
  const head = `${prefix}-${cleanDate}-`;
  let maxSeq = 0;
  for (const d of existingDocs) {
    const val = d.docNo || d.capNo || d.reportNo || "";
    if (val.startsWith(head)) {
      const num = parseInt(val.slice(head.length), 10);
      if (!Number.isNaN(num) && num > maxSeq) maxSeq = num;
    }
  }
  return `${head}${String(maxSeq + 1).padStart(4, "0")}`;
}

export function recordEditDiff(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  actor: ActorSnapshot,
  reason: string
) {
  const changes: Record<string, { before: unknown; after: unknown }> = {};
  for (const key of Object.keys(after)) {
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
      changes[key] = { before: before[key], after: after[key] };
    }
  }
  return {
    at: new Date().toISOString(),
    by: actor,
    reason,
    changes,
  };
}
