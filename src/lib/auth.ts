import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import type { ActorSnapshot, SafeUser, TaskScope, UserRecord, UserRole } from "@/types/qms";

export const SESSION_COOKIE_NAME = "tbs_qms_session";
const SESSION_MAX_AGE_SEC = 60 * 45; // 45 minutes inactivity / shift timeout policy

function getSecret(): string {
  return process.env.QMS_SESSION_SECRET || "tbs-group-qms-sample-center-dev-secret-change-in-prod-2026";
}

export const DEFAULT_USER_PASSWORD = "Tbs@2026";

export function hashPassword(plain: string): string {
  return bcrypt.hashSync(plain, 10);
}

export function verifyPassword(plain: string, hash: string): boolean {
  return bcrypt.compareSync(plain, hash);
}

function getVaultKey(): Buffer {
  return crypto.createHash("sha256").update(getSecret()).digest();
}

export function encryptPasswordForAdmin(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getVaultKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptPasswordForAdmin(payload: string): string | null {
  try {
    const [ivB64, tagB64, dataB64] = payload.split(".");
    if (!ivB64 || !tagB64 || !dataB64) return null;
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      getVaultKey(),
      Buffer.from(ivB64, "base64url")
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64url")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

export interface SessionPayload {
  userId: string;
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
  exp: number;
}

export function signSessionToken(payload: Omit<SessionPayload, "exp">): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SEC,
  };
  const data = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(data).digest("base64url");
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac("sha256", getSecret()).update(data).digest("base64url");
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as SessionPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getSessionFromCookies(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const session = verifySessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  if (session) {
    const { ensureCloudStoreLoaded } = await import("@/lib/server/store");
    await ensureCloudStoreLoaded();
  }
  return session;
}

export function toSafeUser(user: UserRecord): SafeUser {
  const { passwordHash: _ignoredHash, passwordEnc: _ignoredEnc, ...safe } = user;
  return safe;
}

export function toActorSnapshot(session: SessionPayload): ActorSnapshot {
  return {
    id: session.userId,
    employeeCode: session.employeeCode,
    fullName: session.fullName,
    role: session.role,
  };
}

export function isAdmin(session: Pick<SessionPayload, "role">): boolean {
  return session.role === "ADMIN";
}

export function isExecutive(session: Pick<SessionPayload, "role">): boolean {
  return session.role === "ADMIN" || session.role === "DIRECTOR";
}

export function isLabManager(session: Pick<SessionPayload, "role" | "taskScope">): boolean {
  return session.role === "LAB_MANAGER" || session.taskScope === "LAB_MANAGER";
}

export function canAccessClaims(session: Pick<SessionPayload, "role">): boolean {
  return session.role === "ADMIN" || session.role === "DIRECTOR" || session.role === "CLAIMS_MANAGER";
}

export function canReviewInputQa(session: Pick<SessionPayload, "role" | "taskScope">): boolean {
  return (
    session.role === "ADMIN" ||
    session.role === "DIRECTOR" ||
    session.role === "CLAIMS_MANAGER" ||
    session.taskScope === "CLAIMS_AND_INPUT_REVIEW"
  );
}

export function canAccessCfa(session: Pick<SessionPayload, "role" | "canCfa">): boolean {
  return session.role === "ADMIN" || session.role === "DIRECTOR" || Boolean(session.canCfa);
}

export function canAccessLab(session: Pick<SessionPayload, "role" | "labAccess">): boolean {
  return (
    session.role === "ADMIN" ||
    session.role === "DIRECTOR" ||
    session.role === "LAB_MANAGER" ||
    session.role === "QA_LAB" ||
    Boolean(session.labAccess)
  );
}

export function canReportQa(session: Pick<SessionPayload, "role">): boolean {
  return session.role === "ADMIN" || session.role === "QA";
}

export function canAccessWorkshop(session: SessionPayload, workshopId: string): boolean {
  if (session.role === "ADMIN" || session.role === "DIRECTOR") return true;
  if (session.role === "QA" && session.workshopIds.length > 0) {
    return session.workshopIds.includes(workshopId);
  }
  return false;
}

export function defaultHomePath(user: Pick<SessionPayload, "role">): string {
  if (user.role === "SOURCING_VIEWER") return "/records";
  return "/overview";
}
