"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ClipboardList, Plus, X } from "lucide-react";
import { todayYmd } from "@/lib/format";
import type { CapItem, CapStatus, MasterDataBundle, SafeUser } from "@/types/qms";

const CAP_STATUS_STYLE: Record<CapStatus, { label: string; cls: string }> = {
  OPEN: { label: "Mới mở", cls: "bg-rose-50 text-rose-700 ring-rose-200" },
  IN_PROGRESS: { label: "Đang cải thiện", cls: "bg-amber-50 text-amber-800 ring-amber-200" },
  VERIFIED: { label: "Đã xác minh", cls: "bg-blue-50 text-blue-700 ring-blue-200" },
  CLOSED: { label: "Đã đóng CAP", cls: "bg-[#ecfdf5] text-[#065f46] ring-[#008744]/20" },
};

export default function CapPage() {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [master, setMaster] = useState<MasterDataBundle | null>(null);
  const [items, setItems] = useState<CapItem[]>([]);
  const [summary, setSummary] = useState({ total: 0, open: 0, inProgress: 0, verified: 0, closed: 0 });
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    workshopId: "ws-last",
    lineName: "Tổ Gò 1",
    styleCode: "KIPRUN-KID-GRIP",
    issueTitle: "",
    analysis: "",
    improvement: "",
    targetDate: todayYmd(),
    personInCharge: "",
  });

  const load = useCallback(async () => {
    const res = await fetch(`/api/cap?status=${statusFilter}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data.items || []);
      setSummary(data.summary || { total: 0, open: 0, inProgress: 0, verified: 0, closed: 0 });
    }
  }, [statusFilter]);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setUser(d.user)).catch(() => {});
    fetch("/api/master").then((r) => r.json()).then(setMaster).catch(() => {});
  }, []);

  const canWrite = !user?.isGuest && (user?.role === "ADMIN" || user?.role === "QA");

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/cap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setModalOpen(false);
      setForm({ workshopId: "ws-last", lineName: "Tổ Gò 1", styleCode: "", issueTitle: "", analysis: "", improvement: "", targetDate: todayYmd(), personInCharge: "" });
      load();
    }
  };

  const changeStatus = async (id: string, status: CapStatus) => {
    const res = await fetch("/api/cap", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl font-bold text-[#0f172a]">
            <ClipboardList className="h-6 w-6 text-[#008744]" /> Quản lý CAP (Corrective Action Plan)
          </h1>
          <p className="text-sm text-[#475569]">
            Theo chuẩn sheet <strong>CAP WWW</strong> — Vấn đề chất lượng, phân tích gốc rễ, hành động cải thiện & theo dõi đóng hồ sơ
          </p>
        </div>
        {canWrite && (
          <button
            onClick={() => setModalOpen(true)}
            className="touch-target inline-flex items-center gap-2 rounded-xl bg-[#008744] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#15803d]"
          >
            <Plus className="h-4 w-4" /> Lập báo cáo CAP mới
          </button>
        )}
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4"><div className="text-xs text-[#475569]">Tổng CAP</div><div className="mt-1 text-2xl font-extrabold tabular-nums">{summary.total}</div></div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4"><div className="text-xs text-rose-700">Mới mở</div><div className="mt-1 text-2xl font-extrabold text-rose-700 tabular-nums">{summary.open}</div></div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4"><div className="text-xs text-amber-800">Đang cải thiện</div><div className="mt-1 text-2xl font-extrabold text-amber-800 tabular-nums">{summary.inProgress}</div></div>
        <div className="rounded-2xl border border-[#008744]/25 bg-[#ecfdf5] p-4"><div className="text-xs text-[#065f46]">Đã xác minh / Đóng</div><div className="mt-1 text-2xl font-extrabold text-[#008744] tabular-nums">{summary.verified + summary.closed}</div></div>
      </div>

      <div className="flex flex-wrap gap-2">
        {["ALL", "OPEN", "IN_PROGRESS", "VERIFIED", "CLOSED"].map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              statusFilter === st ? "bg-[#008744] text-white" : "bg-white text-[#475569] ring-1 ring-[#e2e8f0] hover:bg-slate-50"
            }`}
          >
            {st === "ALL" ? "Tất cả" : CAP_STATUS_STYLE[st as CapStatus].label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {items.map((c) => {
          const wsName = master?.workshops.find((w) => w.id === c.workshopId)?.name || c.workshopId;
          const badge = CAP_STATUS_STYLE[c.status];
          return (
            <div key={c.id} className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-[#0f172a] px-2.5 py-1 text-[11px] font-bold text-white">{c.capNo}</span>
                  <span className="rounded-full bg-[#ecfdf5] px-2.5 py-0.5 text-[11px] font-bold text-[#065f46]">Tuần {c.weekNo}</span>
                </div>
                {canWrite ? (
                  <select
                    value={c.status}
                    onChange={(e) => changeStatus(c.id, e.target.value as CapStatus)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold ring-1 outline-none ${badge.cls}`}
                  >
                    {Object.entries(CAP_STATUS_STYLE).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                ) : (
                  <span className={`inline-flex rounded-full px-3 py-1 text-[11px] font-bold ring-1 ${badge.cls}`}>{badge.label}</span>
                )}
              </div>
              <div className="mt-3 text-xs font-semibold text-[#008744]">{wsName} · {c.lineName} · Style: <span className="text-[#0f172a]">{c.styleCode}</span></div>
              <h3 className="mt-1 text-base font-bold text-[#0f172a]">{c.issueTitle}</h3>
              <div className="mt-3 space-y-2 text-xs">
                <div className="rounded-xl bg-[#f8fafc] p-3"><b className="text-[#0f172a]">Phân tích gốc rễ:</b> <span className="text-[#475569]">{c.analysis}</span></div>
                <div className="rounded-xl bg-[#ecfdf5]/70 p-3"><b className="text-[#065f46]">Hành động cải thiện:</b> <span className="text-[#0f172a]">{c.improvement}</span></div>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-[#64748b]">
                <span>Phụ trách: <b className="text-[#0f172a]">{c.personInCharge}</b></span>
                <span>QA kiểm: <b className="text-[#0f172a]">{c.inspectorName}</b></span>
                <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5 text-[#008744]" /> Hạn: {c.targetDate}</span>
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <form onSubmit={handleCreate} className="w-full max-w-lg space-y-3.5 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Lập Báo cáo CAP mới</h3>
              <button type="button" onClick={() => setModalOpen(false)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <select value={form.workshopId} onChange={(e) => setForm({ ...form, workshopId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
                {master?.workshops.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
              <input required placeholder="Tổ / Chuyền (VD: Tổ Gò 1)" value={form.lineName} onChange={(e) => setForm({ ...form, lineName: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              <input required placeholder="Mã giày (Style)" value={form.styleCode} onChange={(e) => setForm({ ...form, styleCode: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm uppercase" />
              <input required type="date" value={form.targetDate} onChange={(e) => setForm({ ...form, targetDate: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <input required placeholder="Vấn đề chất lượng" value={form.issueTitle} onChange={(e) => setForm({ ...form, issueTitle: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <textarea required rows={2} placeholder="Phân tích nguyên nhân gốc rễ (4M1E)..." value={form.analysis} onChange={(e) => setForm({ ...form, analysis: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <textarea required rows={2} placeholder="Hành động cải thiện & phòng ngừa..." value={form.improvement} onChange={(e) => setForm({ ...form, improvement: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <input required placeholder="Người chịu trách nhiệm" value={form.personInCharge} onChange={(e) => setForm({ ...form, personInCharge: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">Hủy</button>
              <button type="submit" className="rounded-xl bg-[#008744] px-5 py-2 text-xs font-bold text-white">Lưu CAP</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
