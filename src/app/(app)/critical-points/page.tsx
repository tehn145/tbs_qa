"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Search, Target, X } from "lucide-react";
import { formatDateTimeVi } from "@/lib/format";
import type { MasterDataBundle, SafeUser, SampleRound, StyleCriticalPoint } from "@/types/qms";
import { SAMPLE_ROUND_LABELS } from "@/types/qms";

export default function CriticalPointsPage() {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [master, setMaster] = useState<MasterDataBundle | null>(null);
  const [items, setItems] = useState<StyleCriticalPoint[]>([]);
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    styleCode: "",
    stageId: "sg-st-2",
    sampleRound: "SMS" as SampleRound,
    title: "",
    description: "",
    checkMethod: "",
  });

  const load = useCallback(async () => {
    const res = await fetch(`/api/critical-points?styleCode=${encodeURIComponent(query)}`);
    if (res.ok) {
      const json = await res.json();
      setItems(json.items || []);
    }
  }, [query]);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setUser(d.user)).catch(() => {});
    fetch("/api/master").then((r) => r.json()).then(setMaster).catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/critical-points", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setModalOpen(false);
      setForm({ styleCode: "", stageId: "sg-st-2", sampleRound: "SMS", title: "", description: "", checkMethod: "" });
      load();
    }
  };

  const canEdit = !user?.isGuest && (user?.role === "ADMIN" || user?.role === "QA");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
            <Target className="h-6 w-6 text-amber-600" /> Trọng điểm Mã giày (Style Critical Points)
          </h1>
          <p className="text-sm text-slate-500">
            Khi QC chọn đúng Mã giày ở màn QC Kiểm tra hoặc CFA, hệ thống tự động bật cảnh báo nhắc các điểm trọng yếu này
          </p>
        </div>

        {canEdit && (
          <button
            onClick={() => setModalOpen(true)}
            className="touch-target inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Thêm trọng điểm mới
          </button>
        )}
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm theo Mã giày (VD: TBS-RUN-2601)..."
          className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-sm outline-none focus:border-blue-500"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {items.map((cp) => {
          const stageName = master?.stages.find((s) => s.id === cp.stageId)?.name || cp.stageId;
          return (
            <div key={cp.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-[#0f1e36] px-2.5 py-1 text-xs font-bold text-white">{cp.styleCode}</span>
                  <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200">
                    {SAMPLE_ROUND_LABELS[cp.sampleRound]}
                  </span>
                </div>
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                  {stageName}
                </span>
              </div>

              <h3 className="mt-3 text-base font-bold text-slate-900">{cp.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{cp.description}</p>
              {cp.checkMethod && (
                <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  <span className="font-bold text-slate-900">Phương pháp kiểm chuẩn:</span> {cp.checkMethod}
                </div>
              )}

              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                <span>Cập nhật bởi: <b className="text-slate-700">{cp.createdBySnap.fullName}</b></span>
                <span>{formatDateTimeVi(cp.updatedAt)}</span>
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <form onSubmit={handleCreate} className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Thêm Trọng điểm Mã giày</h3>
              <button type="button" onClick={() => setModalOpen(false)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input required placeholder="Mã giày (VD: TBS-RUN-2601)" value={form.styleCode} onChange={(e) => setForm({ ...form, styleCode: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm uppercase outline-none focus:border-blue-500" />
              <select value={form.sampleRound} onChange={(e) => setForm({ ...form, sampleRound: e.target.value as SampleRound })} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
                {Object.entries(SAMPLE_ROUND_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <select value={form.stageId} onChange={(e) => setForm({ ...form, stageId: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
              {master?.stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <input required placeholder="Tiêu đề điểm trọng yếu" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500" />
            <textarea required rows={3} placeholder="Mô tả chi tiết lỗi cần phòng tránh..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500" />
            <input placeholder="Phương pháp kiểm chuẩn (VD: Thước SPI / Đèn D65)" value={form.checkMethod} onChange={(e) => setForm({ ...form, checkMethod: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">Hủy</button>
              <button type="submit" className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700">Lưu trọng điểm</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
