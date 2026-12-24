"use client";

import { useState } from "react";
import { Bot, Send, Sparkles, User } from "lucide-react";

interface Message {
  role: "assistant" | "user";
  text: string;
  source?: string;
}

const SUGGESTIONS = [
  "Top lỗi Pareto nào đang chiếm tỉ trọng cao nhất?",
  "Khung giờ nào phát sinh tỉ lệ lỗi cao nhất trong ngày?",
  "Tình hình CFA FAIL và Claim hiện tại ra sao?",
  "Tóm tắt nhanh tình hình chất lượng toàn Trung tâm Giày Mẫu",
];

export default function AiCopilotPage() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      text: "Xin chào Sếp & Ban Quản lý! Tôi là **AI Quality Copilot** của Trung tâm Giày Mẫu TBS Group. Bạn có thể đặt câu hỏi trực tiếp bằng tiếng Việt về dữ liệu RFT, Pareto lỗi, Heatmap ca/giờ, CFA hoặc Claim.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const ask = async (question: string) => {
    const q = question.trim();
    if (!q || loading) return;
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/ai/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: res.ok ? data.answer : data.error || "Không thể xử lý câu hỏi.",
          source: data.source,
        },
      ]);
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", text: "Lỗi kết nối API AI Copilot." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[520px] h-[calc(100dvh-165px)] lg:h-[calc(100dvh-135px)] flex-col space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
          <Bot className="h-6 w-6 text-blue-600" /> AI Quality Copilot
        </h1>
        <p className="text-sm text-slate-500">Hỏi đáp trực tiếp bằng tiếng Việt trên dữ liệu nhà xưởng (Gemini API / TBS Statistical Engine)</p>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            onClick={() => ask(s)}
            className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
          >
            <Sparkles className="h-3.5 w-3.5" /> {s}
          </button>
        ))}
      </div>

      {/* Chat History */}
      <div className="flex-1 space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        {messages.map((m, idx) => (
          <div key={idx} className={`flex gap-3 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            {m.role === "assistant" && (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0f1e36] text-white">
                <Bot className="h-4 w-4" />
              </div>
            )}
            <div
              className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                m.role === "user" ? "bg-blue-600 text-white" : "bg-slate-50 text-slate-800 ring-1 ring-slate-200"
              }`}
            >
              {m.text.replace(/\*\*/g, "")}
              {m.source && (
                <div className="mt-2 text-[10px] font-semibold text-slate-400">
                  Nguồn:{" "}
                  {m.source === "groq"
                    ? "Groq AI"
                    : m.source === "gemini"
                    ? "Google Gemini API"
                    : "TBS Analytical Engine"}
                </div>
              )}
            </div>
            {m.role === "user" && (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                <User className="h-4 w-4" />
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <span className="h-2 w-2 animate-pulse rounded-full bg-blue-600" /> AI đang phân tích dữ liệu xưởng...
          </div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
        className="flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Đặt câu hỏi về chất lượng xưởng (VD: Khu nào cần kiểm tra ngay hôm nay?)..."
          className="touch-target flex-1 rounded-2xl border border-slate-200 bg-white px-4 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
        />
        <button
          type="submit"
          disabled={loading}
          className="touch-target inline-flex items-center gap-2 rounded-2xl bg-[#0f1e36] px-6 text-sm font-bold text-white hover:bg-blue-900 disabled:opacity-50"
        >
          <Send className="h-4 w-4" /> Gửi
        </button>
      </form>
    </div>
  );
}
