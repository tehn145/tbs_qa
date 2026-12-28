import { NextResponse } from "next/server";
import { canGuestView, getSessionFromCookies, isGuestSession } from "@/lib/auth";
import { readStore } from "@/lib/server/store";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session) && !canGuestView(session, "CFA_ANALYTICS")) {
    return NextResponse.json({ error: "Tài khoản Khách chưa được cấp quyền xem Phân tích kiểm hàng CFA." }, { status: 403 });
  }

  const state = readStore();
  const cfas = state.cfaInspections.filter((c) => !c.isDeleted);

  const total = cfas.length;
  const passCount = cfas.filter((c) => c.result === "PASS").length;
  const failCount = cfas.filter((c) => c.result === "FAIL").length;
  const passRate = total > 0 ? Number(((passCount / total) * 100).toFixed(1)) : 0;

  const groupPassFail = <T extends string>(getter: (c: (typeof cfas)[number]) => T) => {
    const map = new Map<string, { name: string; pass: number; fail: number; totalLot: number }>();
    for (const c of cfas) {
      const key = getter(c);
      const cur = map.get(key) || { name: key, pass: 0, fail: 0, totalLot: 0 };
      if (c.result === "PASS") cur.pass += 1;
      else cur.fail += 1;
      cur.totalLot += c.lotSize;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.pass + b.fail - (a.pass + a.fail));
  };

  const failDefectMap = new Map<string, { code: string; name: string; qty: number }>();
  for (const c of cfas.filter((x) => x.result === "FAIL")) {
    for (const d of c.defects) {
      const cur = failDefectMap.get(d.defectCodeId) || { code: d.code, name: d.name, qty: 0 };
      cur.qty += d.qty;
      failDefectMap.set(d.defectCodeId, cur);
    }
  }

  return NextResponse.json({
    summary: { total, passCount, failCount, passRate },
    byCustomer: groupPassFail((c) => c.customerName),
    byStyle: groupPassFail((c) => c.styleCode),
    byPo: cfas.slice(0, 15).map((c) => ({
      docNo: c.docNo,
      poNumber: c.poNumber,
      styleCode: c.styleCode,
      customerName: c.customerName,
      lotSize: c.lotSize,
      sampleSize: c.sampleSize,
      majorCount: c.majorCount,
      majorAc: c.majorAc,
      minorCount: c.minorCount,
      minorAc: c.minorAc,
      result: c.result,
      inspectionDate: c.inspectionDate,
    })),
    topFailDefects: Array.from(failDefectMap.values()).sort((a, b) => b.qty - a.qty),
  });
}
