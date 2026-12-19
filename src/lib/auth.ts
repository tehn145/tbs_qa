import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import type { ActorSnapshot, SafeUser, UserRecord, UserRole } from "@/types/qms";

export const SESSION_COOKIE_NAME = "tbs_qms_session";
const SESSION_MAX_AGE_SEC = 60 * 60 * 12; // 12 hours shift

function getSecret(): string {
  return process.env.QMS_SESSION_SECRET || "tbs-group-qms-sample-center-dev-secret-change-in-prod-2026";
}

export function hashPassword(plain: string): string {
  return bcrypt.hashSync(plain, 10);
}

export function verifyPassword(plain: string, hash: string): boolean {
  return bcrypt.compareSync(plain, hash);
}

export interface SessionPayload {
  userId: string;
  employeeCode: string;
  fullName: string;
  title?: string;
  email: string;
  role: UserRole;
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
  return verifySessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
}

export function toSafeUser(user: UserRecord): SafeUser {
  const { passwordHash: _ignored, ...safe } = user;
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

export function canAccessClaims(session: Pick<SessionPayload, "role">): boolean {
  return session.role === "ADMIN" || session.role === "DIRECTOR" || session.role === "CLAIMS_MANAGER";
}

export function canAccessCfa(session: Pick<SessionPayload, "role" | "canCfa">): boolean {
  return session.role === "ADMIN" || session.role === "DIRECTOR" || Boolean(session.canCfa);
}

export function canAccessLab(session: Pick<SessionPayload, "role" | "labAccess">): boolean {
  return session.role === "ADMIN" || session.role === "DIRECTOR" || session.role === "QA_LAB" || Boolean(session.labAccess);
}

export function canReportQa(session: Pick<SessionPayload, "role">): boolean {
  return session.role === "ADMIN" || session.role === "QA" || session.role === "QA_LAB";
}

export function canAccessWorkshop(session: SessionPayload, workshopId: string): boolean {
  if (session.role === "ADMIN" || session.role === "DIRECTOR") return true;
  if (session.workshopIds.length === 0) return true;
  return session.workshopIds.includes(workshopId);
}

export function defaultHomePath(user: Pick<SessionPayload, "role">): string {
  if (user.role === "CLAIMS_MANAGER") return "/claims";
  if (user.role === "QA_LAB") return "/lab";
  if (user.role === "QA") return "/qc-check";
  return "/dashboard";
}
