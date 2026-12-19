import type { CfaMethod, CfaOrderType, CfaResult } from "@/types/qms";

export interface AqlRow {
  minLot: number;
  maxLot: number;
  codeLetter: string;
  sampleSize: number;
  aql15: { ac: number; re: number };
  aql25: { ac: number; re: number };
  aql40: { ac: number; re: number };
}

/**
 * ISO 2859-1 / ANSI ASQ Z1.4 — General Inspection Level II, Single Sampling (Normal)
 * Verified against diagonal acceptance progression of Table II-A.
 */
export const ISO_2859_LEVEL_II_TABLE: AqlRow[] = [
  { minLot: 2, maxLot: 8, codeLetter: "A", sampleSize: 2, aql15: { ac: 0, re: 1 }, aql25: { ac: 0, re: 1 }, aql40: { ac: 0, re: 1 } },
  { minLot: 9, maxLot: 15, codeLetter: "B", sampleSize: 3, aql15: { ac: 0, re: 1 }, aql25: { ac: 0, re: 1 }, aql40: { ac: 0, re: 1 } },
  { minLot: 16, maxLot: 25, codeLetter: "C", sampleSize: 5, aql15: { ac: 0, re: 1 }, aql25: { ac: 0, re: 1 }, aql40: { ac: 0, re: 1 } },
  { minLot: 26, maxLot: 50, codeLetter: "D", sampleSize: 8, aql15: { ac: 0, re: 1 }, aql25: { ac: 0, re: 1 }, aql40: { ac: 1, re: 2 } },
  { minLot: 51, maxLot: 90, codeLetter: "E", sampleSize: 13, aql15: { ac: 0, re: 1 }, aql25: { ac: 1, re: 2 }, aql40: { ac: 1, re: 2 } },
  { minLot: 91, maxLot: 150, codeLetter: "F", sampleSize: 20, aql15: { ac: 0, re: 1 }, aql25: { ac: 1, re: 2 }, aql40: { ac: 2, re: 3 } },
  { minLot: 151, maxLot: 280, codeLetter: "G", sampleSize: 32, aql15: { ac: 1, re: 2 }, aql25: { ac: 2, re: 3 }, aql40: { ac: 3, re: 4 } },
  { minLot: 281, maxLot: 500, codeLetter: "H", sampleSize: 50, aql15: { ac: 2, re: 3 }, aql25: { ac: 3, re: 4 }, aql40: { ac: 5, re: 6 } },
  { minLot: 501, maxLot: 1200, codeLetter: "J", sampleSize: 80, aql15: { ac: 3, re: 4 }, aql25: { ac: 5, re: 6 }, aql40: { ac: 7, re: 8 } },
  { minLot: 1201, maxLot: 3200, codeLetter: "K", sampleSize: 125, aql15: { ac: 5, re: 6 }, aql25: { ac: 7, re: 8 }, aql40: { ac: 10, re: 11 } },
  { minLot: 3201, maxLot: 10000, codeLetter: "L", sampleSize: 200, aql15: { ac: 7, re: 8 }, aql25: { ac: 10, re: 11 }, aql40: { ac: 14, re: 15 } },
  { minLot: 10001, maxLot: 35000, codeLetter: "M", sampleSize: 315, aql15: { ac: 10, re: 11 }, aql25: { ac: 14, re: 15 }, aql40: { ac: 21, re: 22 } },
  { minLot: 35001, maxLot: 150000, codeLetter: "N", sampleSize: 500, aql15: { ac: 14, re: 15 }, aql25: { ac: 21, re: 22 }, aql40: { ac: 21, re: 22 } },
  { minLot: 150001, maxLot: 500000, codeLetter: "P", sampleSize: 800, aql15: { ac: 21, re: 22 }, aql25: { ac: 21, re: 22 }, aql40: { ac: 21, re: 22 } },
  { minLot: 500001, maxLot: Number.MAX_SAFE_INTEGER, codeLetter: "Q", sampleSize: 1250, aql15: { ac: 21, re: 22 }, aql25: { ac: 21, re: 22 }, aql40: { ac: 21, re: 22 } },
];

export interface AqlPlan {
  lotSize: number;
  method: CfaMethod;
  orderType: CfaOrderType;
  codeLetter: string;
  baseSampleSize: number;
  sampleSize: number;
  aqlMajor: number;
  aqlMinor: number;
  criticalAc: number;
  criticalRe: number;
  majorAc: number;
  majorRe: number;
  minorAc: number;
  minorRe: number;
  note: string;
}

export function calculateAqlPlan(params: {
  lotSize: number;
  method: CfaMethod;
  orderType: CfaOrderType;
  aqlMajor?: number;
  aqlMinor?: number;
}): AqlPlan {
  const lotSize = Math.max(1, Math.floor(params.lotSize || 1));
  const aqlMajor = params.aqlMajor === 1.5 ? 1.5 : 2.5;
  const aqlMinor = 4.0;

  if (params.method === "FULL_100") {
    return {
      lotSize,
      method: "FULL_100",
      orderType: params.orderType,
      codeLetter: "100%",
      baseSampleSize: lotSize,
      sampleSize: lotSize,
      aqlMajor,
      aqlMinor,
      criticalAc: 0,
      criticalRe: 1,
      majorAc: 0,
      majorRe: 1,
      minorAc: Math.max(0, Math.floor(lotSize * 0.02)),
      minorRe: Math.max(1, Math.floor(lotSize * 0.02) + 1),
      note: "Kiểm 100% toàn lô: 0 lỗi Critical/Major được chấp nhận.",
    };
  }

  const row =
    ISO_2859_LEVEL_II_TABLE.find((r) => lotSize >= r.minLot && lotSize <= r.maxLot) ??
    ISO_2859_LEVEL_II_TABLE[0];

  const baseSampleSize = Math.min(lotSize, row.sampleSize);
  const sampleSize =
    params.orderType === "SPECIAL_DOUBLE" ? Math.min(lotSize, baseSampleSize * 2) : baseSampleSize;

  const majorRule = aqlMajor === 1.5 ? row.aql15 : row.aql25;
  const minorRule = row.aql40;

  return {
    lotSize,
    method: "AQL",
    orderType: params.orderType,
    codeLetter: row.codeLetter,
    baseSampleSize,
    sampleSize,
    aqlMajor,
    aqlMinor,
    criticalAc: 0,
    criticalRe: 1,
    majorAc: majorRule.ac,
    majorRe: majorRule.re,
    minorAc: minorRule.ac,
    minorRe: minorRule.re,
    note:
      params.orderType === "SPECIAL_DOUBLE"
        ? `Đơn đặc biệt: Tự động nhân đôi số đôi rút kiểm (${baseSampleSize} × 2 = ${sampleSize}, tối đa cỡ lô ${lotSize}).`
        : `Áp dụng bảng ISO 2859-1 / ANSI Z1.4 Level II (Code Letter ${row.codeLetter}).`,
  };
}

export function evaluateCfaResult(params: {
  criticalCount: number;
  majorCount: number;
  minorCount: number;
  criticalAc: number;
  majorAc: number;
  minorAc: number;
}): { result: CfaResult; reasons: string[] } {
  const reasons: string[] = [];
  if (params.criticalCount > params.criticalAc) {
    reasons.push(`Lỗi Nghiêm trọng (${params.criticalCount}) vượt ngưỡng chấp nhận Ac=${params.criticalAc}.`);
  }
  if (params.majorCount > params.majorAc) {
    reasons.push(`Lỗi Nặng (${params.majorCount}) vượt ngưỡng chấp nhận Ac=${params.majorAc}.`);
  }
  if (params.minorCount > params.minorAc) {
    reasons.push(`Lỗi Nhẹ (${params.minorCount}) vượt ngưỡng chấp nhận Ac=${params.minorAc}.`);
  }
  return {
    result: reasons.length === 0 ? "PASS" : "FAIL",
    reasons,
  };
}
