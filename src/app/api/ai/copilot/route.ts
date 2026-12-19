import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/auth";
import { answerCopilotQuestion } from "@/lib/server/ai-service";
import { buildDashboardAnalytics } from "@/lib/server/analytics";
import { readStore } from "@/lib/server/store";

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (session.role !== "ADMIN" && session.role !== "DIRECTOR") {
    return NextResponse.json({ error: "AI Quality Copilot dành cho Admin & Ban Giám đốc." }, { status: 403 });
  }

  const { question } = (await req.json()) as { question: string };
  if (!question?.trim()) {
    return NextResponse.json({ error: "Vui lòng nhập câu hỏi." }, { status: 400 });
  }

  const state = readStore();
  const analytics = buildDashboardAnalytics(state, {});
  const totalClaimsUsd = state.claims.reduce((s, c) => s + c.amountUsd, 0);
  const openClaims = state.claims.filter((c) => c.status !== "CLOSED").length;
  const failPos = state.cfaInspections
    .filter((c) => !c.isDeleted && c.result === "FAIL")
    .map((c) => `${c.poNumber} (${c.styleCode})`)
    .join(", ");

  const extra = `Claims đang mở: ${openClaims} hồ sơ (tổng giá trị ${totalClaimsUsd} USD). Các lô CFA FAIL: ${failPos || "Không có"}.`;
  const result = await answerCopilotQuestion(question.trim(), analytics, extra);
  return NextResponse.json(result);
}
