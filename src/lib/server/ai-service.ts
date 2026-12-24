import { GoogleGenAI } from "@google/genai";
import type { Ai4m1eAnalysis } from "@/types/qms";
import type { buildDashboardAnalytics } from "./analytics";

type AnalyticsPayload = ReturnType<typeof buildDashboardAnalytics>;

async function callGroqChat(prompt: string, jsonMode: boolean): Promise<{ text: string; model: string } | null> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) return null;
  const model = process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile";
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      messages: [
        {
          role: "system",
          content: jsonMode
            ? "Bạn là chuyên gia QMS ngành giày da xuất khẩu. Chỉ trả về DUY NHẤT JSON hợp lệ, không thêm markdown."
            : "Bạn là AI Quality Copilot nội bộ của TBS Group — Trung tâm Giày Mẫu. Trả lời bằng tiếng Việt súc tích, chuyên nghiệp, bám sát số liệu được cung cấp.",
        },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Groq HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content?.trim() || "";
  if (!text) return null;
  return { text, model };
}

export async function generate4m1eAnalysis(analytics: AnalyticsPayload, filterLabel: string): Promise<Ai4m1eAnalysis> {
  const prompt = `Bạn là Giám đốc Chất lượng (QMS Expert) của TBS Group — Trung tâm Giày Mẫu (ngành giày da xuất khẩu).
Hãy phân tích dữ liệu chất lượng sau (Bộ lọc: ${filterLabel}) và trả về DUY NHẤT JSON hợp lệ theo schema:
{
  "executiveSummary": "tóm tắt điều hành 2-3 câu ngắn gọn bằng tiếng Việt",
  "keyTrends": ["3-4 xu hướng nổi bật"],
  "rootCause4M1E": {
    "man": "nguyên nhân con người",
    "machine": "nguyên nhân máy móc thiết bị",
    "material": "nguyên nhân nguyên vật liệu",
    "method": "nguyên nhân phương pháp/SOP",
    "environment": "nguyên nhân môi trường xưởng"
  },
  "immediateActions": [
    { "priority": "CAO" | "TRUNG BÌNH", "action": "hành động cụ thể", "owner": "bộ phận phụ trách", "deadline": "thời hạn" }
  ],
  "riskAlerts": ["2-3 cảnh báo rủi ro cần Sếp lưu ý"]
}

Dữ liệu tổng hợp:
- KPI: RFT=${analytics.kpis.rftPct}% (MoM ${analytics.kpis.mom.rftDiffPts > 0 ? "+" : ""}${analytics.kpis.mom.rftDiffPts} pts), Defect Rate=${analytics.kpis.defectRatePct}%, Tổng lỗi=${analytics.kpis.totalDefects}, Tổng kiểm=${analytics.kpis.checkedQty}, Số phiếu=${analytics.kpis.ticketCount}, CFA PASS=${analytics.kpis.cfaPassCount}, CFA FAIL=${analytics.kpis.cfaFailCount}
- Theo khu vực: ${JSON.stringify(analytics.workshopBreakdown.map((w) => ({ name: w.name, rft: w.rftPct, defects: w.totalDefects })))}
- Top lỗi Pareto: ${JSON.stringify(analytics.pareto.slice(0, 6))}
- Top công đoạn lỗi: ${JSON.stringify(analytics.stageBreakdown.slice(0, 5))}
- Theo khung giờ: ${JSON.stringify(analytics.hourly.map((h) => ({ slot: h.slot, rate: h.defectRatePct })))}`;

  // 1. Primary: Groq API (free & fast)
  let aiErrorReason = "";
  if (process.env.GROQ_API_KEY?.trim()) {
    try {
      const groq = await callGroqChat(prompt, true);
      if (groq) {
        const cleaned = groq.text.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
        const parsed = JSON.parse(cleaned) as Omit<Ai4m1eAnalysis, "generatedAt" | "source" | "model">;
        return {
          ...parsed,
          generatedAt: new Date().toISOString(),
          source: "groq",
          model: groq.model,
        };
      }
    } catch (err) {
      aiErrorReason = err instanceof Error ? err.message.slice(0, 120) : "Groq lỗi kết nối";
      console.error("Groq API fallback triggered:", err);
    }
  }

  // 2. Secondary: Google Gemini API
  const apiKey = process.env.GEMINI_API_KEY;
  const modelName = process.env.GEMINI_MODEL || "gemini-2.5-flash";

  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const res = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: { responseMimeType: "application/json" },
      });
      const text = res.text || "";
      const parsed = JSON.parse(text) as Omit<Ai4m1eAnalysis, "generatedAt" | "source" | "model">;
      return {
        ...parsed,
        generatedAt: new Date().toISOString(),
        source: "gemini",
        model: modelName,
      };
    } catch (err) {
      if (!aiErrorReason) {
        aiErrorReason = err instanceof Error ? err.message.slice(0, 120) : "Gemini lỗi kết nối";
      }
      console.error("Gemini API fallback triggered:", err);
    }
  }

  // Deterministic analytical fallback when neither GROQ_API_KEY nor GEMINI_API_KEY is configured yet
  const worstWs = [...analytics.workshopBreakdown].sort((a, b) => a.rftPct - b.rftPct)[0];
  const topDefect = analytics.pareto[0];
  const secondDefect = analytics.pareto[1];
  const worstHour = [...analytics.hourly].sort((a, b) => b.defectRatePct - a.defectRatePct)[0];
  const worstStage = analytics.stageBreakdown[0];
  const rftTrendWord = analytics.kpis.mom.rftDiffPts >= 0 ? "cải thiện" : "giảm";

  return {
    generatedAt: new Date().toISOString(),
    source: "analytical-fallback",
    model: aiErrorReason
      ? `TBS Statistical 4M1E Engine (Fallback: ${aiErrorReason})`
      : "TBS Statistical 4M1E Engine (chưa gắn GROQ_API_KEY / GEMINI_API_KEY)",
    executiveSummary: `Trong kỳ lọc (${filterLabel}), Trung tâm Giày Mẫu đạt RFT ${analytics.kpis.rftPct}% (${rftTrendWord} ${Math.abs(analytics.kpis.mom.rftDiffPts)} điểm % so với kỳ trước), tỉ lệ lỗi ${analytics.kpis.defectRatePct}% trên ${analytics.kpis.checkedQty} đôi kiểm. Điểm nghẽn lớn nhất tập trung tại ${worstWs?.name ?? "xưởng"} với top lỗi là ${topDefect ? `[${topDefect.code}] ${topDefect.name}` : "chưa đáng kể"}.`,
    keyTrends: [
      `Top 2 mã lỗi (${topDefect?.code ?? "N/A"}${secondDefect ? `, ${secondDefect.code}` : ""}) chiếm khoảng ${secondDefect?.cumulativePct ?? topDefect?.pct ?? 0}% tổng lỗi hiển thị (quy luật Pareto 80/20).`,
      `Khung giờ phát sinh tỉ lệ lỗi cao nhất: ${worstHour?.slot ?? "—"} (${worstHour?.defectRatePct ?? 0}%).`,
      `Tình trạng CFA: ${analytics.kpis.cfaPassCount} lô PASS / ${analytics.kpis.cfaFailCount} lô FAIL.`,
      worstStage ? `Công đoạn cần siết chặt kiểm soát đầu tiên: ${worstStage.name} (${worstStage.totalDefects} lỗi).` : "Chưa phát sinh điểm nóng công đoạn.",
    ],
    rootCause4M1E: {
      man: `Tốc độ đổi mã mẫu liên tục tại ${worstWs?.name ?? "chuyền mẫu"} làm thao tác tay nghề không đồng đều ở khung giờ cao điểm ${worstHour?.slot ?? "cuối buổi"}.`,
      machine: `Cần rà soát lực căng chỉ máy may, nhiệt độ & áp suất máy ép keo/ép đế khi chuyển đổi giữa các dòng đế EVA/cao su.`,
      material: `Một số lô da/vật tư mẫu mới có độ đàn hồi và ánh màu khác biệt nhẹ, dễ gây lỗi cắt/lệch màu hoặc bám keo yếu.`,
      method: `Chưa chuẩn hóa kiểm 3 đôi đầu chuyền (First-Piece Check) theo danh sách Trọng điểm mã giày trước khi chạy loạt mẫu.`,
      environment: `Nhiệt độ và độ ẩm khu vực quét keo/sấy hoạt hóa có thể ảnh hưởng thời gian mở keo vào khung giờ trưa - chiều.`,
    },
    immediateActions: [
      {
        priority: "CAO",
        action: `Tổ chức kiểm 3 đôi đầu chuyền & nhắc lại Trọng điểm mã giày ngay tại ${worstStage?.name ?? worstWs?.name ?? "tổ mẫu"}.`,
        owner: "Trưởng xưởng & Tổ trưởng",
        deadline: "Ngay trong ca hiện tại",
      },
      {
        priority: "CAO",
        action: `Khoanh vùng và phân tích gốc lỗi ${topDefect ? `[${topDefect.code}] ${topDefect.name}` : "chính"}, chụp ảnh chuẩn OK/NG cập nhật lên hệ thống.`,
        owner: "QC Lead & Kỹ thuật mẫu",
        deadline: "Trong vòng 24 giờ",
      },
      {
        priority: "TRUNG BÌNH",
        action: `Tăng tần suất kiểm chéo (patrol QA) tại khung giờ ${worstHour?.slot ?? "Chiều"} và kiểm tra thông số máy ép/máy may.`,
        owner: "Bộ phận Bảo trì & QC",
        deadline: "3 ngày tới",
      },
    ],
    riskAlerts: [
      analytics.kpis.cfaFailCount > 0 ? `Có ${analytics.kpis.cfaFailCount} lô CFA bị FAIL trong kỳ — cần rà soát trước khi giao mẫu khách hàng.` : "Không ghi nhận lô CFA FAIL mới trong kỳ lọc.",
      worstWs && worstWs.rftPct < 92 ? `${worstWs.name} đang có RFT ${worstWs.rftPct}% dưới ngưỡng mục tiêu an toàn.` : "Các phân xưởng duy trì mức RFT ổn định quanh mục tiêu.",
    ],
  };
}

export async function answerCopilotQuestion(
  question: string,
  analytics: AnalyticsPayload,
  extraContext: string
): Promise<{ answer: string; source: "groq" | "gemini" | "analytical-fallback" }> {
  const prompt = `Bạn là AI Quality Copilot nội bộ của TBS Group — Trung tâm Giày Mẫu (5A Đường Đỗ Mười, Phường Dĩ An, TP.HCM).
Trả lời bằng tiếng Việt súc tích, chuyên nghiệp, có số liệu dẫn chứng chính xác từ dữ liệu thực tế dưới đây. Không bịa số liệu không có trong dữ liệu.

Dữ liệu hiện tại:
- KPI 30 ngày gần nhất: RFT=${analytics.kpis.rftPct}%, Defect Rate=${analytics.kpis.defectRatePct}%, Tổng kiểm=${analytics.kpis.checkedQty}, Tổng lỗi=${analytics.kpis.totalDefects}, CFA PASS=${analytics.kpis.cfaPassCount}, CFA FAIL=${analytics.kpis.cfaFailCount}
- Phân xưởng: ${JSON.stringify(analytics.workshopBreakdown)}
- Top lỗi Pareto: ${JSON.stringify(analytics.pareto.slice(0, 8))}
- Top công đoạn: ${JSON.stringify(analytics.stageBreakdown.slice(0, 6))}
- Bối cảnh thêm: ${extraContext}

Câu hỏi của Sếp/Quản lý: ${question}`;

  // 1. Primary: Groq API (free & fast)
  if (process.env.GROQ_API_KEY?.trim()) {
    try {
      const groq = await callGroqChat(prompt, false);
      if (groq) {
        return { answer: groq.text, source: "groq" };
      }
    } catch (err) {
      console.error("Groq Copilot fallback:", err);
    }
  }

  // 2. Secondary: Google Gemini API
  const apiKey = process.env.GEMINI_API_KEY;
  const modelName = process.env.GEMINI_MODEL || "gemini-2.5-flash";

  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const res = await ai.models.generateContent({ model: modelName, contents: prompt });
      return { answer: res.text || "Không có phản hồi từ AI.", source: "gemini" };
    } catch (err) {
      console.error("Gemini Copilot fallback:", err);
    }
  }

  const q = question.toLowerCase();
  const worstWs = [...analytics.workshopBreakdown].sort((a, b) => a.rftPct - b.rftPct)[0];
  const top3 = analytics.pareto.slice(0, 3);
  const worstStage = analytics.stageBreakdown[0];
  const worstHour = [...analytics.hourly].sort((a, b) => b.defectRatePct - a.defectRatePct)[0];

  if (q.includes("pareto") || q.includes("top lỗi") || q.includes("lỗi nào nhiều")) {
    return {
      source: "analytical-fallback",
      answer: `**Top 3 lỗi phát sinh nhiều nhất hiện tại:**\n${top3
        .map((d, i) => `${i + 1}. **[${d.code}] ${d.name}** — ${d.qty} lỗi (${d.pct}%, tích lũy ${d.cumulativePct}%)`)
        .join("\n")}\n\nKhuyến nghị ưu tiên xử lý dứt điểm lỗi đứng đầu tại **${worstStage?.name ?? "công đoạn trọng điểm"}** để cải thiện nhanh tỉ lệ RFT.`,
    };
  }
  if (q.includes("giờ") || q.includes("ca") || q.includes("heatmap")) {
    return {
      source: "analytical-fallback",
      answer: `Khung giờ có tỉ lệ lỗi cao nhất là **${worstHour?.slot}** với tỉ lệ lỗi **${worstHour?.defectRatePct}%** (${worstHour?.totalDefects} lỗi / ${worstHour?.checkedQty} đôi kiểm).\n\nNên bố trí tăng cường kiểm soát đầu khung giờ này tại **${worstWs?.name}**.`,
    };
  }
  if (q.includes("cfa") || q.includes("claim") || q.includes("rớt")) {
    return {
      source: "analytical-fallback",
      answer: `Tổng hợp CFA trong kỳ: **${analytics.kpis.cfaPassCount} lô PASS** và **${analytics.kpis.cfaFailCount} lô FAIL**.\n${extraContext}\n\nCần siết chặt bước kiểm ảnh minh chứng bắt buộc và kiểm đối chiếu Trọng điểm mã giày trước khi rút mẫu CFA.`,
    };
  }

  return {
    source: "analytical-fallback",
    answer: `**Tình hình tổng quan Trung tâm Giày Mẫu:**\n- **RFT:** ${analytics.kpis.rftPct}% (MoM: ${analytics.kpis.mom.rftDiffPts >= 0 ? "+" : ""}${analytics.kpis.mom.rftDiffPts} điểm %)\n- **Tỉ lệ lỗi:** ${analytics.kpis.defectRatePct}% (${analytics.kpis.totalDefects} lỗi / ${analytics.kpis.checkedQty} đôi kiểm)\n- **Khu vực cần ưu tiên nhất:** ${worstWs?.name} (RFT ${worstWs?.rftPct}%)\n- **Lỗi chiếm tỉ trọng cao nhất:** ${top3[0] ? `[${top3[0].code}] ${top3[0].name} (${top3[0].qty} lỗi)` : "Không có"}\n\n*(Đang chạy động cơ phân tích nội bộ — cấu hình \`GROQ_API_KEY\` hoặc \`GEMINI_API_KEY\` trên Vercel để bật hội thoại AI tự do.)*`,
  };
}
