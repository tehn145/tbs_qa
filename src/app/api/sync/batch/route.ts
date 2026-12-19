import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/auth";
import { POST as postQc } from "@/app/api/inspections/qc/route";
import { POST as postCfa } from "@/app/api/inspections/cfa/route";

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const body = (await req.json()) as {
    items: Array<{ kind: "QC" | "CFA"; clientUuid: string; payload: unknown }>;
  };

  const results: Array<{ clientUuid: string; ok: boolean; error?: string }> = [];
  for (const item of body.items || []) {
    try {
      const fakeReq = new Request(req.url, {
        method: "POST",
        headers: req.headers,
        body: JSON.stringify(item.payload),
      });
      const res = item.kind === "QC" ? await postQc(fakeReq) : await postCfa(fakeReq);
      if (res.ok) {
        results.push({ clientUuid: item.clientUuid, ok: true });
      } else {
        const j = await res.json().catch(() => ({ error: "Sync failed" }));
        results.push({ clientUuid: item.clientUuid, ok: false, error: j.error });
      }
    } catch (err) {
      results.push({
        clientUuid: item.clientUuid,
        ok: false,
        error: err instanceof Error ? err.message : "Unknown error",
      });
    }
  }

  return NextResponse.json({ results });
}
