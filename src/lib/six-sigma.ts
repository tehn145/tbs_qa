/**
 * Six Sigma Quality Analytics Utilities (DPMO, Sigma Level, FTY, RTY, p-Chart UCL/LCL)
 */

export interface SixSigmaMetrics {
  checkedQty: number;
  defects: number;
  opportunitiesPerUnit: number;
  dpu: number;      // Defects Per Unit
  dpmo: number;     // Defects Per Million Opportunities
  sigmaLevel: number;
  ftyPct: number;   // First Time Yield (%)
  grade: "World-Class (≥5σ)" | "Tốt (4σ–5σ)" | "Trung bình (3σ–4σ)" | "Cần cải tiến (<3σ)";
}

/**
 * Standard Motorola approximation (includes 1.5σ shift):
 * Sigma = 0.8406 + sqrt(29.37 - 2.221 * ln(DPMO))
 */
export function computeSixSigma(
  checkedQty: number,
  defects: number,
  opportunitiesPerUnit = 5
): SixSigmaMetrics {
  const safeChecked = Math.max(0, checkedQty);
  const safeDefects = Math.max(0, defects);
  const opps = Math.max(1, opportunitiesPerUnit);

  if (safeChecked === 0) {
    return {
      checkedQty: 0,
      defects: 0,
      opportunitiesPerUnit: opps,
      dpu: 0,
      dpmo: 0,
      sigmaLevel: 6.0,
      ftyPct: 100,
      grade: "World-Class (≥5σ)",
    };
  }

  const dpu = safeDefects / safeChecked;
  const rawDpmo = (safeDefects / (safeChecked * opps)) * 1_000_000;
  const dpmo = Math.round(rawDpmo);

  let sigmaLevel = 6.0;
  if (rawDpmo >= 933_200) {
    sigmaLevel = 0.5;
  } else if (rawDpmo > 3.4) {
    const inner = 29.37 - 2.221 * Math.log(rawDpmo);
    sigmaLevel = inner > 0 ? Math.min(6.0, Math.max(0.5, 0.8406 + Math.sqrt(inner))) : 0.5;
  }
  sigmaLevel = Number(sigmaLevel.toFixed(2));

  const ftyPct = Number((Math.exp(-dpu) * 100).toFixed(2));

  let grade: SixSigmaMetrics["grade"] = "Cần cải tiến (<3σ)";
  if (sigmaLevel >= 5.0) grade = "World-Class (≥5σ)";
  else if (sigmaLevel >= 4.0) grade = "Tốt (4σ–5σ)";
  else if (sigmaLevel >= 3.0) grade = "Trung bình (3σ–4σ)";

  return {
    checkedQty: safeChecked,
    defects: safeDefects,
    opportunitiesPerUnit: opps,
    dpu: Number(dpu.toFixed(4)),
    dpmo,
    sigmaLevel,
    ftyPct,
    grade,
  };
}

/**
 * p-Chart Control Limits (3-sigma limits for proportion defective)
 */
export function computePChartLimits(points: Array<{ label: string; checked: number; defective: number }>) {
  const totalChecked = points.reduce((s, p) => s + p.checked, 0);
  const totalDef = points.reduce((s, p) => s + p.defective, 0);
  const pBar = totalChecked > 0 ? totalDef / totalChecked : 0;

  return {
    clPct: Number((pBar * 100).toFixed(2)),
    points: points.map((pt) => {
      const ratePct = pt.checked > 0 ? (pt.defective / pt.checked) * 100 : 0;
      const sigma = pt.checked > 0 ? Math.sqrt((pBar * (1 - pBar)) / pt.checked) : 0;
      const uclPct = Math.min(100, (pBar + 3 * sigma) * 100);
      const lclPct = Math.max(0, (pBar - 3 * sigma) * 100);
      return {
        label: pt.label,
        ratePct: Number(ratePct.toFixed(2)),
        uclPct: Number(uclPct.toFixed(2)),
        lclPct: Number(lclPct.toFixed(2)),
        outOfControl: ratePct > uclPct,
      };
    }),
  };
}
