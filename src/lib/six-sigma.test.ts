import { describe, expect, it } from "vitest";
import { computePChartLimits, computeSixSigma } from "./six-sigma";

describe("Six Sigma Calculator", () => {
  it("computes DPMO and Sigma Level accurately", () => {
    const perfect = computeSixSigma(1000, 0, 5);
    expect(perfect.dpmo).toBe(0);
    expect(perfect.sigmaLevel).toBe(6);

    const worldClass = computeSixSigma(100000, 1, 5); // 2 DPMO
    expect(worldClass.sigmaLevel).toBeGreaterThanOrEqual(5.8);

    const typical = computeSixSigma(1000, 30, 5); // 6,000 DPMO ≈ 4.0σ
    expect(typical.dpmo).toBe(6000);
    expect(typical.sigmaLevel).toBeGreaterThan(3.9);
    expect(typical.sigmaLevel).toBeLessThan(4.2);
  });

  it("computes p-Chart UCL/LCL and flags out-of-control points", () => {
    const chart = computePChartLimits([
      { label: "W1", checked: 100, defective: 2 },
      { label: "W2", checked: 100, defective: 3 },
      { label: "W3", checked: 100, defective: 25 },
    ]);
    expect(chart.clPct).toBe(10);
    expect(chart.points[2].ratePct).toBe(25);
    expect(chart.points[2].outOfControl).toBe(true);
  });
});
