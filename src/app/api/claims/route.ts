import { NextResponse } from "next/server";
import { z } from "zod";
import { canAccessClaims, getSessionFromCookies, isGuestSession, toActorSnapshot } from "@/lib/auth";
import { appendAuditLog, persistStore, readStore, recordEditDiff, waitForCloudFlush } from "@/lib/server/store";
import type { QualityClaim } from "@/types/qms";

function normalizeTbsNos(raw?: string): string {
  if (!raw) return "";
  const seen = new Set<string>();
  const parts: string[] = [];
  for (const token of raw.split(/[,;/\n\r]+/)) {
    const clean = token.trim().toUpperCase();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      parts.push(clean);
    }
  }
  return parts.join(", ");
}

const CreateClaimSchema = z.object({
  claimNo: z.string().min(2),
  claimYear: z.number().int().min(2020).max(2035),
  tbsNo: z.string().optional(),
  shipToCountry: z.string().optional(),
  sapNo: z.string().optional(),
  sku: z.string().optional(),
  upperColor: z.string().optional(),
  lotQty: z.number().int().min(0).optional(),
  claimQty: z.number().int().min(0).optional(),
  bGradeQty: z.number().int().min(0).optional(),
  cGradeQty: z.number().int().min(0).optional(),
  sewingLine: z.string().optional(),
  lastingLine: z.string().optional(),
  inspectionDate: z.string().optional(),
  shipDate: z.string().optional(),
  claimDate: z.string().optional(),
  isDismissed: z.boolean().optional(),
  poNumber: z.string().min(1),
  styleCode: z.string().min(1),
  customerName: z.string().min(1),
  responsibleWorkshopId: z.string().min(1),
  defectSummary: z.string().min(3),
  amountUsd: z.number().min(0),
  rootCause4m1e: z.string().default(""),
  capaAction: z.string().default(""),
  dueDate: z.string().optional(),
});

function baseQirNo(claimNo: string): string {
  return claimNo.replace(/\s*\([^)]+\)\s*$/, "").trim().toUpperCase();
}

function groupClaimsByQir(list: QualityClaim[], exchangeRateVnd: number): QualityClaim[] {
  const map = new Map<string, QualityClaim>();
  for (const c of list) {
    const key = baseQirNo(c.claimNo);
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        ...c,
        claimNo: key,
        tbsNo: normalizeTbsNos(c.tbsNo),
      });
    } else {
      const mergedTbs = normalizeTbsNos([existing.tbsNo, c.tbsNo].filter(Boolean).join(", "));
      const lotQty = (existing.lotQty || 0) + (c.lotQty || 0);
      const claimQty = (existing.claimQty || 0) + (c.claimQty || 0);
      const bGradeQty = (existing.bGradeQty || 0) + (c.bGradeQty || 0);
      const cGradeQty = (existing.cGradeQty || 0) + (c.cGradeQty || 0);
      const amountUsd = Number(((existing.amountUsd || 0) + (c.amountUsd || 0)).toFixed(2));
      map.set(key, {
        ...existing,
        tbsNo: mergedTbs,
        lotQty,
        claimQty,
        bGradeQty,
        cGradeQty,
        amountUsd,
        amountVnd: Math.round(amountUsd * exchangeRateVnd),
      });
    }
  }
  return Array.from(map.values());
}

export async function GET(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  if (!canAccessClaims(session)) return NextResponse.json({ error: "Chỉ Admin, PGĐ QLCL hoặc TP HTQLCL (Trần Hoài Bảo) mới có quyền truy cập Claim khách hàng." }, { status: 403 });

  const url = new URL(req.url);
  const year = url.searchParams.get("year");
  const q = url.searchParams.get("q")?.trim().toLowerCase();

  const state = readStore();
  let items = groupClaimsByQir([...state.claims], state.exchangeRateVnd);
  if (year && year !== "ALL") items = items.filter((c) => String(c.claimYear) === year);
  if (q) {
    items = items.filter((c) => {
      const wsName = state.workshops.find((w) => w.id === c.responsibleWorkshopId)?.name || "";
      return (
        c.claimNo.toLowerCase().includes(q) ||
        (c.tbsNo || "").toLowerCase().includes(q) ||
        c.poNumber.toLowerCase().includes(q) ||
        c.styleCode.toLowerCase().includes(q) ||
        c.customerName.toLowerCase().includes(q) ||
        wsName.toLowerCase().includes(q)
      );
    });
  }

  items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const years = Array.from(new Set(state.claims.map((c) => c.claimYear))).sort((a, b) => b - a);
  return NextResponse.json({
    items,
    years,
    exchangeRateVnd: state.exchangeRateVnd,
    totals: {
      count: items.length,
      totalUsd: Number(items.reduce((s, c) => s + c.amountUsd, 0).toFixed(2)),
      totalVndAtCurrentRate: Math.round(items.reduce((s, c) => s + c.amountUsd * state.exchangeRateVnd, 0)),
    },
  });
}

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session) || session.role === "DIRECTOR" || !canAccessClaims(session)) {
    return NextResponse.json({ error: "Chỉ Trần Hoài Bảo (Claims) hoặc Admin được tạo hồ sơ Claim (PGĐ QLCL / Khách ở chế độ xem)." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = CreateClaimSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dữ liệu Claim không hợp lệ" }, { status: 400 });
  }

  const state = readStore();
  const actor = toActorSnapshot(session);
  const nowIso = new Date().toISOString();
  const item: QualityClaim = {
    id: `clm_${Date.now()}`,
    ...parsed.data,
    claimNo: parsed.data.claimNo.trim().toUpperCase(),
    tbsNo: normalizeTbsNos(parsed.data.tbsNo),
    poNumber: parsed.data.poNumber.trim().toUpperCase(),
    styleCode: parsed.data.styleCode.trim().toUpperCase(),
    exchangeRateVnd: state.exchangeRateVnd,
    amountVnd: Math.round(parsed.data.amountUsd * state.exchangeRateVnd),
    status: "OPEN",
    createdBy: actor.id,
    createdBySnap: actor,
    createdAt: nowIso,
    updatedAt: nowIso,
    editHistory: [],
  };

  state.claims.unshift(item);
  appendAuditLog(state, {
    entityType: "CLAIM",
    entityId: item.id,
    action: "CREATE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    afterData: { claimNo: item.claimNo, amountUsd: item.amountUsd, amountVnd: item.amountVnd },
    reason: "Tạo hồ sơ Claim chất lượng",
  });
  persistStore(state);
  await waitForCloudFlush();
  return NextResponse.json({ item }, { status: 201 });
}

export async function PATCH(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session) || session.role === "DIRECTOR" || !canAccessClaims(session)) {
    return NextResponse.json({ error: "Chỉ Trần Hoài Bảo (Claims) hoặc Admin được cập nhật Claim / tỷ giá." }, { status: 403 });
  }

  const body = (await req.json()) as {
    exchangeRateVnd?: number;
    id?: string;
    status?: QualityClaim["status"];
    capaAction?: string;
    rootCause4m1e?: string;
    tbsNo?: string;
  };
  const state = readStore();
  const actor = toActorSnapshot(session);

  if (typeof body.exchangeRateVnd === "number" && body.exchangeRateVnd >= 1000) {
    const oldRate = state.exchangeRateVnd;
    state.exchangeRateVnd = Math.round(body.exchangeRateVnd);
    appendAuditLog(state, {
      entityType: "SETTING",
      entityId: "exchange_rate_vnd",
      action: "UPDATE",
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      beforeData: { exchangeRateVnd: oldRate },
      afterData: { exchangeRateVnd: state.exchangeRateVnd },
      reason: "Cập nhật tỷ giá USD/VND tính Claim",
    });
    persistStore(state);
  await waitForCloudFlush();
    return NextResponse.json({ exchangeRateVnd: state.exchangeRateVnd });
  }

  if (body.id) {
    const claim = state.claims.find((c) => c.id === body.id);
    if (!claim) return NextResponse.json({ error: "Không tìm thấy Claim" }, { status: 404 });
    const before = { status: claim.status, capaAction: claim.capaAction, rootCause4m1e: claim.rootCause4m1e, tbsNo: claim.tbsNo || "" };
    if (body.status) claim.status = body.status;
    if (body.capaAction !== undefined) claim.capaAction = body.capaAction;
    if (body.rootCause4m1e !== undefined) claim.rootCause4m1e = body.rootCause4m1e;
    if (body.tbsNo !== undefined) claim.tbsNo = normalizeTbsNos(body.tbsNo);
    claim.updatedBy = actor.id;
    claim.updatedAt = new Date().toISOString();
    claim.editHistory.push(
      recordEditDiff(
        before,
        { status: claim.status, capaAction: claim.capaAction, rootCause4m1e: claim.rootCause4m1e, tbsNo: claim.tbsNo || "" },
        actor,
        "Cập nhật trạng thái / TBS No / CAPA Claim"
      )
    );

    appendAuditLog(state, {
      entityType: "CLAIM",
      entityId: claim.id,
      action: "UPDATE",
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      beforeData: before,
      afterData: { status: claim.status },
      reason: "Cập nhật xử lý Claim",
    });
    persistStore(state);
  await waitForCloudFlush();
    return NextResponse.json({ item: claim });
  }

  return NextResponse.json({ error: "Thiếu dữ liệu cập nhật" }, { status: 400 });
}
