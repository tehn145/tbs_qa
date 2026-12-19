import { describe, expect, it } from "vitest";
import { calculateAqlPlan, evaluateCfaResult } from "./aql-calculator";

describe("ISO 2859-1 / ANSI Z1.4 AQL Calculator", () => {
  it("matches exact Table II-A Level II sample sizes and Ac/Re", () => {
    const cases = [
      { lot: 120, code: "F", n: 20, majAc: 1, majRe: 2, minAc: 2, minRe: 3 },
      { lot: 250, code: "G", n: 32, majAc: 2, majRe: 3, minAc: 3, minRe: 4 },
      { lot: 400, code: "H", n: 50, majAc: 3, majRe: 4, minAc: 5, minRe: 6 },
      { lot: 1000, code: "J", n: 80, majAc: 5, majRe: 6, minAc: 7, minRe: 8 },
      { lot: 3000, code: "K", n: 125, majAc: 7, majRe: 8, minAc: 10, minRe: 11 },
      { lot: 5000, code: "L", n: 200, majAc: 10, majRe: 11, minAc: 14, minRe: 15 },
      { lot: 20000, code: "M", n: 315, majAc: 14, majRe: 15, minAc: 21, minRe: 22 },
    ];
    for (const c of cases) {
      const plan = calculateAqlPlan({ lotSize: c.lot, method: "AQL", orderType: "NORMAL", aqlMajor: 2.5 });
      expect(plan.codeLetter).toBe(c.code);
      expect(plan.sampleSize).toBe(c.n);
      expect(plan.majorAc).toBe(c.majAc);
      expect(plan.majorRe).toBe(c.majRe);
      expect(plan.minorAc).toBe(c.minAc);
      expect(plan.minorRe).toBe(c.minRe);
      expect(plan.criticalAc).toBe(0);
      expect(plan.criticalRe).toBe(1);
    }
  });

  it("doubles sample size for SPECIAL_DOUBLE order capped at lot size", () => {
    const plan = calculateAqlPlan({ lotSize: 1000, method: "AQL", orderType: "SPECIAL_DOUBLE" });
    expect(plan.baseSampleSize).toBe(80);
    expect(plan.sampleSize).toBe(160);

    const smallPlan = calculateAqlPlan({ lotSize: 15, method: "AQL", orderType: "SPECIAL_DOUBLE" });
    expect(smallPlan.sampleSize).toBe(6);
  });

  it("supports FULL_100 inspection", () => {
    const plan = calculateAqlPlan({ lotSize: 45, method: "FULL_100", orderType: "NORMAL" });
    expect(plan.sampleSize).toBe(45);
    expect(plan.majorAc).toBe(0);
  });

  it("evaluates PASS/FAIL strictly", () => {
    expect(evaluateCfaResult({ criticalCount: 0, majorCount: 7, minorCount: 10, criticalAc: 0, majorAc: 7, minorAc: 10 }).result).toBe("PASS");
    expect(evaluateCfaResult({ criticalCount: 1, majorCount: 0, minorCount: 0, criticalAc: 0, majorAc: 7, minorAc: 10 }).result).toBe("FAIL");
    expect(evaluateCfaResult({ criticalCount: 0, majorCount: 8, minorCount: 0, criticalAc: 0, majorAc: 7, minorAc: 10 }).result).toBe("FAIL");
    expect(evaluateCfaResult({ criticalCount: 0, majorCount: 0, minorCount: 11, criticalAc: 0, majorAc: 7, minorAc: 10 }).result).toBe("FAIL");
  });
});
