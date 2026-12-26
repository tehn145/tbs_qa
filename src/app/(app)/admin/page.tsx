"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Download, Eye, EyeOff, History, KeyRound, Plus, RotateCcw, Settings, ShieldCheck, Trash2, Users } from "lucide-react";
import { formatDateTimeVi, formatPct } from "@/lib/format";
import type { AuditLogEntry, MasterDataBundle, SafeUser, UserRole } from "@/types/qms";
import { ROLE_LABELS } from "@/types/qms";

interface UserWithStats extends SafeUser {
  stats: {
    qcTickets: number;
    cfaTickets: number;
    recycleTickets?: number;
    labReports: number;
    capReports: number;
    claimsCount?: number;
    remindersSent?: number;
    totalChecked: number;
    totalDefects: number;
    avgRftPct: number | null;
    totalEdits: number;
    suspiciousEdits: number;
    todayCount?: number;
    kpiSummary?: string;
  };
}

export default function AdminPage() {
  const [me, setMe] = useState<SafeUser | null>(null);
  const [tab, setTab] = useState<"USERS" | "AUDIT" | "MASTER">("USERS");
  const [users, setUsers] = useState<UserWithStats[]>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [master, setMaster] = useState<MasterDataBundle | null>(null);
  const [actorFilter, setActorFilter] = useState("ALL");

  // Admin Backup / Restore / Google Drive 5 TB
  const [bkBusy, setBkBusy] = useState(false);
  const [bkMsg, setBkMsg] = useState<{ ok: boolean; text: string; url?: string } | null>(null);

  const backupToGDrive = async () => {
    setBkBusy(true);
    setBkMsg(null);
    try {
      const res = await fetch("/api/admin/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "gdrive_backup" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBkMsg({ ok: false, text: json.error || "Chưa thể sao lưu lên Google Drive." });
        return;
      }
      setBkMsg({
        ok: true,
        text: `Đã sao lưu lên Google Drive: ${json.fileName} (${json.counts?.qc || 0} QA · ${json.counts?.lab || 0} LAB · ${json.counts?.claims || 0} Claims)`,
        url: json.url,
      });
    } catch {
      setBkMsg({ ok: false, text: "Lỗi kết nối khi sao lưu lên Google Drive." });
    } finally {
      setBkBusy(false);
    }
  };

  const offloadPhotosToGDrive = async () => {
    setBkBusy(true);
    setBkMsg(null);
    try {
      const res = await fetch("/api/admin/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "offload_photos" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBkMsg({ ok: false, text: json.error || "Chưa thể chuyển ảnh cũ sang Google Drive." });
        return;
      }
      if (json.moved === 0 && json.failed === 0) {
        setBkMsg({
          ok: true,
          text: `Supabase đã tối ưu rồi (0 ảnh base64 cần chuyển · DB hiện tại: ${json.afterKB} KB).`,
        });
      } else {
        setBkMsg({
          ok: true,
          text: `Đã chuyển ${json.moved} ảnh sang Google Drive 5 TB (giảm DB Supabase từ ${json.beforeKB} KB → ${json.afterKB} KB${json.failed ? ` · lỗi ${json.failed} ảnh` : ""})!`,
        });
      }
    } catch {
      setBkMsg({ ok: false, text: "Lỗi kết nối khi chuyển ảnh sang Google Drive." });
    } finally {
      setBkBusy(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!window.confirm(`Khôi phục toàn bộ hệ thống từ file "${file.name}"? (Dữ liệu hiện tại sẽ được thay thế bằng bản backup này.)`)) {
      return;
    }
    setBkBusy(true);
    setBkMsg(null);
    try {
      const text = await file.text();
      const backupJson = JSON.parse(text);
      const res = await fetch("/api/admin/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore", backupJson }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBkMsg({ ok: false, text: json.error || "Không khôi phục được file backup." });
        return;
      }
      setBkMsg({
        ok: true,
        text: `Khôi phục thành công: ${json.counts?.users || 0} tài khoản · ${json.counts?.qc || 0} QA · ${json.counts?.lab || 0} LAB · ${json.counts?.claims || 0} Claims!`,
      });
      loadAll(me?.role);
    } catch {
      setBkMsg({ ok: false, text: "File JSON không hợp lệ hoặc bị lỗi." });
    } finally {
      setBkBusy(false);
    }
  };

  // Admin Bulk Delete by Module & Date
  const [delTarget, setDelTarget] = useState("LAB_FLOW");
  const [delFrom, setDelFrom] = useState("");
  const [delTo, setDelTo] = useState("");
  const [delPreview, setDelPreview] = useState<{ matchedCount: number; label: string; breakdown: Record<string, number> } | null>(null);
  const [delBusy, setDelBusy] = useState(false);
  const [delMsg, setDelMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const checkBulkDelete = async () => {
    setDelBusy(true);
    setDelMsg(null);
    setDelPreview(null);
    try {
      const res = await fetch("/api/admin/bulk-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: delTarget, fromDate: delFrom, toDate: delTo, dryRun: true }),
      });
      const json = await res.json();
      if (!res.ok) {
        setDelMsg({ ok: false, text: json.error || "Không kiểm tra được dữ liệu." });
        return;
      }
      setDelPreview(json);
    } finally {
      setDelBusy(false);
    }
  };

  const executeBulkDelete = async () => {
    const rangeLabel = delFrom || delTo ? `${delFrom || "đầu"} → ${delTo || "nay"}` : "TẤT CẢ NGÀY";
    const ok = window.confirm(
      `CẢNH BÁO: Bạn chắc chắn muốn XÓA SẠCH mục đã chọn (${rangeLabel})?\nBao gồm cả phiếu đang test, đang chờ kết quả. Thao tác sẽ đồng bộ thẳng lên Supabase!`
    );
    if (!ok) return;
    setDelBusy(true);
    setDelMsg(null);
    try {
      const res = await fetch("/api/admin/bulk-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: delTarget, fromDate: delFrom, toDate: delTo, dryRun: false }),
      });
      const json = await res.json();
      if (!res.ok) {
        setDelMsg({ ok: false, text: json.error || "Không xóa được dữ liệu." });
        return;
      }
      setDelPreview(null);
      setDelMsg({
        ok: true,
        text: `Đã xóa ${json.deletedCount} bản ghi (${json.label}) và đồng bộ Supabase thành công!`,
      });
    } finally {
      setDelBusy(false);
    }
  };

  const [newUser, setNewUser] = useState({
    employeeCode: "",
    fullName: "",
    title: "",
    email: "",
    password: "",
    role: "QA" as UserRole,
    taskScope: "QA_OAI_MATERIAL",
    canCfa: false,
    labAccess: false,
  });
  const [feedback, setFeedback] = useState("");
  const [revealedPass, setRevealedPass] = useState<Record<string, string>>({});

  const changeUserPasswordDirect = async (u: UserWithStats) => {
    const nextPass = window.prompt(`Nhập mật khẩu mới cho ${u.fullName} (tối thiểu 6 ký tự):`, "");
    if (nextPass === null) return;
    if (nextPass.trim().length < 6) {
      setFeedback("Mật khẩu mới phải từ 6 ký tự trở lên.");
      return;
    }
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, action: "SET_PASSWORD", newPassword: nextPass.trim() }),
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback(json.error || "Không thể đổi mật khẩu.");
      return;
    }
    setRevealedPass((prev) => ({ ...prev, [u.id]: json.password || nextPass.trim() }));
    setFeedback(`Đã đổi mật khẩu trực tiếp cho ${u.fullName}!`);
    loadAll(me?.role);
  };

  const revealPassword = async (u: UserWithStats) => {
    if (revealedPass[u.id]) {
      setRevealedPass((prev) => {
        const next = { ...prev };
        delete next[u.id];
        return next;
      });
      return;
    }
    const res = await fetch(`/api/admin/users/password?userId=${encodeURIComponent(u.id)}`);
    const json = await res.json();
    if (!res.ok) {
      setFeedback(json.error || "Không thể xem mật khẩu.");
      return;
    }
    setRevealedPass((prev) => ({ ...prev, [u.id]: json.password }));
    loadAll(me?.role);
  };

  const resetToDefaultPassword = async (u: UserWithStats) => {
    if (!window.confirm(`Đặt lại mật khẩu gốc (Tbs@2026) cho tài khoản ${u.fullName}?`)) return;
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, action: "RESET_PASSWORD" }),
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback(json.error || "Không thể đặt lại mật khẩu.");
      return;
    }
    setRevealedPass((prev) => ({ ...prev, [u.id]: json.resetTo || "Tbs@2026" }));
    setFeedback(`Đã khôi phục mật khẩu gốc (${json.resetTo || "Tbs@2026"}) cho ${u.fullName}!`);
    loadAll(me?.role);
  };

  const loadAll = useCallback(async (role?: UserRole) => {
    const [uRes, mRes] = await Promise.all([fetch("/api/admin/users"), fetch("/api/master")]);
    if (uRes.ok) setUsers((await uRes.json()).users || []);
    if (mRes.ok) setMaster(await mRes.json());
    if (role === "ADMIN") {
      const lRes = await fetch(`/api/admin/audit-logs?actorId=${actorFilter}`);
      if (lRes.ok) setLogs((await lRes.json()).logs || []);
    }
  }, [actorFilter]);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        setMe(d.user);
        loadAll(d.user?.role);
      })
      .catch(() => {});
  }, [loadAll]);

  const isAdmin = me?.role === "ADMIN";

  const toggleActive = async (u: UserWithStats) => {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, isActive: !u.isActive }),
    });
    if (res.ok) loadAll(me?.role);
  };

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback("");
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newUser),
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback(json.error || "Không tạo được tài khoản");
      return;
    }
    setNewUser({
      employeeCode: "",
      fullName: "",
      title: "",
      email: "",
      password: "",
      role: "QA",
      taskScope: "QA_OAI_MATERIAL",
      canCfa: false,
      labAccess: false,
    });
    setFeedback("Đã cấp phát tài khoản mới thành công!");
    loadAll(me?.role);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl font-bold text-[#0f172a]">
            <ShieldCheck className="h-6 w-6 text-[#008744]" /> Quản trị Hệ thống &amp; Tài khoản
          </h1>
          <p className="text-sm text-[#475569]">
            {isAdmin
              ? "Quyền Quản trị cao nhất (Admin — Ngô Kim Thành): Xem toàn bộ Audit Log kể cả Phó Giám đốc."
              : "Chế độ xem nhân sự & cấu trúc xưởng (Audit Log hệ thống chỉ dành cho Admin)."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/admin/kpi-export"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#ea580c]/30 bg-orange-50 px-3.5 py-2 text-xs font-bold text-[#c2410c] hover:bg-orange-100"
          >
            <Download className="h-3.5 w-3.5" /> Xuất KPI 15 nhân sự (.xlsx)
          </a>
          <div className="flex rounded-xl bg-white p-1 ring-1 ring-[#e2e8f0]">
            <button onClick={() => setTab("USERS")} className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${tab === "USERS" ? "bg-[#008744] text-white" : "text-[#475569]"}`}>
              <Users className="h-3.5 w-3.5" /> {users.length || 15} Tài khoản cấp phát
            </button>
            {isAdmin && (
              <button onClick={() => setTab("AUDIT")} className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${tab === "AUDIT" ? "bg-[#008744] text-white" : "text-[#475569]"}`}>
                <History className="h-3.5 w-3.5" /> Audit Log (ALL)
              </button>
            )}
            <button onClick={() => setTab("MASTER")} className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${tab === "MASTER" ? "bg-[#008744] text-white" : "text-[#475569]"}`}>
              <Settings className="h-3.5 w-3.5" /> Cấu trúc Xưởng Mẫu
            </button>
          </div>
        </div>
      </div>

      {feedback && <div className="rounded-xl border border-[#008744]/25 bg-[#ecfdf5] px-4 py-2.5 text-xs font-semibold text-[#065f46]">{feedback}</div>}

      {tab === "USERS" && (
        <div className="space-y-4">
          {isAdmin && (
            <form onSubmit={createUser} className="space-y-2.5 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
              <div className="text-xs font-extrabold text-[#0f172a]">Thêm nhân sự &amp; Cấp quyền theo vị trí</div>
              <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                <input required placeholder="Mã NV (QA-005)" value={newUser.employeeCode} onChange={(e) => setNewUser({ ...newUser, employeeCode: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs uppercase" />
                <input required placeholder="Họ và tên" value={newUser.fullName} onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
                <input required type="email" placeholder="Email nội bộ" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
                <input required type="password" placeholder="Mật khẩu (≥6)" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
                <select
                  value={newUser.role}
                  onChange={(e) => {
                    const role = e.target.value as UserRole;
                    setNewUser({
                      ...newUser,
                      role,
                      labAccess: role === "QA_LAB" || role === "LAB_MANAGER" || role === "ADMIN",
                      taskScope:
                        role === "QA"
                          ? "QA_OAI_MATERIAL"
                          : role === "QA_LAB"
                          ? "LAB_UYEN_31_SLIP"
                          : role === "LAB_MANAGER"
                          ? "LAB_MANAGER"
                          : role === "CLAIMS_MANAGER"
                          ? "CLAIMS_AND_INPUT_REVIEW"
                          : "",
                    });
                  }}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                >
                  <option value="QA">Nhân viên QA</option>
                  <option value="QA_LAB">Nhân viên LAB</option>
                  <option value="LAB_MANAGER">Trưởng phòng LAB</option>
                  <option value="CLAIMS_MANAGER">Claims &amp; Kiểm soát Đầu vào</option>
                  <option value="SOURCING_VIEWER">Đội Sourcing (Chỉ xem Anh Oai)</option>
                  <option value="DIRECTOR">PGĐ QLCL</option>
                  <option value="ADMIN">Admin</option>
                </select>
                <select
                  value={newUser.taskScope}
                  onChange={(e) => setNewUser({ ...newUser, taskScope: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                  title="Vị trí / Phạm vi công việc"
                >
                  <option value="">-- Mặc định theo vai trò --</option>
                  <optgroup label="Bộ phận QA">
                    <option value="QA_OAI_MATERIAL">QA Vật tư (Da/PU/Mesh)</option>
                    <option value="QA_DIEP_DETAIL">QA Chi tiết (Chặt/In/Ép/Thêu)</option>
                    <option value="QA_HIEN_CFM">QA Giày CFM (Conform)</option>
                    <option value="QA_THOA_SAMPLE">QA Mẫu / Mũ / Đế / Gò / TP</option>
                    <option value="CLAIMS_AND_INPUT_REVIEW">Claims &amp; Giám sát QA</option>
                    <option value="SOURCING_OAI_VIEWER">Khách Sourcing (Chỉ xem Anh Oai)</option>
                  </optgroup>
                  <optgroup label="Phòng LAB (3.1 & 3.2)">
                    <option value="LAB_MANAGER">Trưởng phòng LAB (Full sửa/lùi bước)</option>
                    <option value="LAB_HAI_MERRELL">LAB Bước 1 — Merrell</option>
                    <option value="LAB_HANG_CAT_SAUCONY">LAB Bước 1 — CAT / Merrell</option>
                    <option value="LAB_HIEU_SKU">LAB Bước 2 — Tiến hành test</option>
                    <option value="LAB_UYEN_31_SLIP">LAB Bước 3 — 3.1 &amp; Slip</option>
                    <option value="LAB_HA_COMPOUND_34">LAB Bước 3 — 3.1/3.4/In Ép</option>
                    <option value="LAB_LONG_PROP65">LAB Bước 3 — 3.2 &amp; Prop 65/RSL</option>
                    <option value="LAB_TAN_CUT">Cắt liệu (Tân)</option>
                  </optgroup>
                </select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <input
                    placeholder="Chức danh hiển thị (tùy chọn)"
                    value={newUser.title}
                    onChange={(e) => setNewUser({ ...newUser, title: e.target.value })}
                    className="w-56 rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
                  />
                  <label className="flex items-center gap-1.5 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={newUser.canCfa}
                      onChange={(e) => setNewUser({ ...newUser, canCfa: e.target.checked })}
                    />
                    Quyền CFA (AQL)
                  </label>
                  <label className="flex items-center gap-1.5 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={newUser.labAccess}
                      onChange={(e) => setNewUser({ ...newUser, labAccess: e.target.checked })}
                    />
                    Truy cập LAB
                  </label>
                </div>
                <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#008744] px-4 py-2 text-xs font-bold text-white hover:bg-[#15803d]">
                  <Plus className="h-4 w-4" /> Cấp tài khoản
                </button>
              </div>
            </form>
          )}

          <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-xs">
                <thead className="bg-[#f8fafc] font-bold text-[#475569] uppercase">
                  <tr>
                    <th className="px-4 py-3">Nhân sự</th>
                    <th className="px-4 py-3">Chức danh / Phạm vi</th>
                    <th className="px-4 py-3">Vai trò RBAC</th>
                    <th className="px-4 py-3 text-right">Hôm nay</th>
                    <th className="px-4 py-3">KPI Tự động (Đúng vai trò)</th>
                    <th className="px-4 py-3 text-right">RFT TB</th>
                    <th className="px-4 py-3 text-center">Bất thường</th>
                    {isAdmin && <th className="px-4 py-3 text-center">Mật khẩu (Admin)</th>}
                    <th className="px-4 py-3 text-center">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          {u.avatarUrl ? (
                            <img src={u.avatarUrl} alt={u.fullName} className="h-8 w-8 rounded-full border border-[#008744]/30 bg-white object-cover object-top" />
                          ) : (
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-[#065f46]">
                              {u.employeeCode.slice(-2)}
                            </span>
                          )}
                          <div>
                            <div className="font-bold text-[#0f172a]">{u.fullName}</div>
                            <div className="text-[11px] text-slate-500">{u.employeeCode} · {u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#475569]">{u.title || "—"}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          u.role === "ADMIN" ? "bg-[#0f172a] text-white" :
                          u.role === "DIRECTOR" ? "bg-[#ecfdf5] text-[#065f46]" :
                          u.role === "CLAIMS_MANAGER" ? "bg-[#fef3c7] text-[#92400e]" :
                          "bg-slate-100 text-slate-700"
                        }`}>
                          {ROLE_LABELS[u.role]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-extrabold text-[#008744] tabular-nums">{u.stats.todayCount ?? 0}</td>
                      <td className="px-4 py-3 text-[11px] font-semibold text-slate-800">
                        {u.stats.kpiSummary || `${u.stats.qcTickets}/${u.stats.cfaTickets}/${u.stats.labReports}`}
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums">{u.stats.avgRftPct !== null ? formatPct(u.stats.avgRftPct) : "—"}</td>
                      <td className="px-4 py-3 text-center">
                        {u.stats.suspiciousEdits > 0 ? (
                          <span className="inline-flex items-center gap-0.5 rounded bg-rose-100 px-1.5 py-0.5 font-bold text-rose-700">
                            <AlertTriangle className="h-3 w-3" /> {u.stats.suspiciousEdits}
                          </span>
                        ) : "0"}
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-center">
                          <div className="flex flex-col items-center gap-1">
                            {revealedPass[u.id] ? (
                              <span className="rounded bg-[#fef3c7] px-2 py-0.5 font-mono text-[11px] font-bold text-[#92400e]">
                                {revealedPass[u.id]}
                              </span>
                            ) : (
                              <span className={`text-[10px] font-bold ${u.passwordChangedAt ? "text-[#008744]" : "text-slate-400"}`}>
                                {u.passwordChangedAt ? "Đã đổi riêng" : "Gốc"}
                              </span>
                            )}
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => revealPassword(u)}
                                title={revealedPass[u.id] ? "Ẩn mật khẩu" : "Xem mật khẩu hiện tại"}
                                className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-[#0f172a] hover:bg-slate-50"
                              >
                                {revealedPass[u.id] ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                                {revealedPass[u.id] ? "Ẩn" : "Xem"}
                              </button>
                              <button
                                type="button"
                                onClick={() => changeUserPasswordDirect(u)}
                                title="Đổi mật khẩu trực tiếp cho tài khoản này"
                                className="inline-flex items-center gap-0.5 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[10px] font-bold text-blue-700 hover:bg-blue-100"
                              >
                                <KeyRound className="h-3 w-3" /> Đổi MK
                              </button>
                              <button
                                type="button"
                                onClick={() => resetToDefaultPassword(u)}
                                title="Đặt lại về mật khẩu gốc (Tbs@2026)"
                                className="inline-flex items-center gap-0.5 rounded-lg border border-[#ea580c]/30 bg-[#fff7ed] px-2 py-1 text-[10px] font-bold text-[#c2410c] hover:bg-[#ffedd5]"
                              >
                                <RotateCcw className="h-3 w-3" /> Reset
                              </button>
                            </div>
                          </div>
                        </td>
                      )}
                      <td className="px-4 py-3 text-center">
                        {isAdmin && u.id !== me?.id ? (
                          <button onClick={() => toggleActive(u)} className={`rounded-full px-3 py-1 text-[11px] font-bold ${u.isActive ? "bg-[#ecfdf5] text-[#065f46]" : "bg-rose-100 text-rose-700"}`}>
                            {u.isActive ? "Hoạt động" : "Đã khóa"}
                          </button>
                        ) : (
                          <span className="rounded-full bg-[#ecfdf5] px-2.5 py-1 text-[11px] font-bold text-[#065f46]">Hoạt động</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "AUDIT" && isAdmin && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e2e8f0] bg-white p-3.5">
            <span className="text-xs font-bold text-[#0f172a]">
              Log chi tiết (Đăng nhập / Đăng xuất / Tự thoát 45p / Up ảnh / Chỉnh sửa / Nhắc nhở / Retest):
            </span>
            <select value={actorFilter} onChange={(e) => setActorFilter(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold">
              <option value="ALL">Tất cả người dùng</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.fullName} ({u.role})</option>)}
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="bg-[#f8fafc] font-bold text-[#475569] uppercase">
                  <tr>
                    <th className="px-4 py-3">Thời gian</th>
                    <th className="px-4 py-3">Người thao tác</th>
                    <th className="px-4 py-3">Phân hệ / Hành động</th>
                    <th className="px-4 py-3">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-500">{formatDateTimeVi(l.createdAt)}</td>
                      <td className="px-4 py-3"><b className="text-[#0f172a]">{l.actorName}</b><div className="text-[10px] font-bold text-[#008744]">{l.actorRole}</div></td>
                      <td className="px-4 py-3"><span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-bold">{l.entityType}</span><span className="rounded bg-[#ecfdf5] px-1.5 py-0.5 font-bold text-[#065f46]">{l.action}</span></td>
                      <td className="px-4 py-3 text-[#475569]">{l.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "MASTER" && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
          {master?.workshops.map((w) => (
            <div key={w.id} className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="rounded bg-[#008744] px-2 py-0.5 text-[10px] font-bold text-white">{w.code}</span>
                <span className="text-[11px] font-bold text-[#ea580c]">KPI ≤ {w.defectTargetPct}%</span>
              </div>
              <h3 className="mt-1.5 text-sm font-bold text-[#0f172a]">{w.name}</h3>
              {w.ownerNames && <div className="mt-1 text-[10px] font-semibold text-[#065f46]">PT: {w.ownerNames}</div>}
              <div className="mt-2.5 space-y-1 text-xs">
                {master.lines.filter((l) => l.workshopId === w.id).map((l) => (
                  <div key={l.id} className="rounded-lg bg-[#f8fafc] px-2.5 py-1.5 font-medium">{l.code} — {l.name}</div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Admin-only Bulk Delete Panel (by module & date, including pending/in-progress!) */}
      {me?.role === "ADMIN" && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-5 shadow-xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display flex items-center gap-2 text-base font-bold text-rose-900">
                <Trash2 className="h-5 w-5 text-rose-600" />
                Dọn / Xóa dữ liệu hàng loạt theo mục &amp; ngày (Chỉ Admin)
              </h2>
              <p className="text-xs text-rose-800/80">
                Xóa được tất cả trạng thái — kể cả mẫu đang test, chờ kết quả, Prop 65, RSL, Tân cắt liệu. Để trống ngày để xóa toàn bộ mục đó.
              </p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-slate-700">Mục cần xóa</label>
              <select
                value={delTarget}
                onChange={(e) => {
                  setDelTarget(e.target.value);
                  setDelPreview(null);
                }}
                className="w-full rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-slate-900"
              >
                <option value="QA">QA — Tất cả phiếu kiểm QA</option>
                <option value="LAB_ALL">LAB — Tất cả (gồm đang test, chờ KQ, Prop 65, RSL, Tân)</option>
                <option value="LAB_FLOW">LAB — Chỉ luồng 3.1 / 3.2 (gồm đang test &amp; chờ KQ)</option>
                <option value="PROP65">Prop 65 — Báo cáo Prop 65</option>
                <option value="RSL">RSL — Báo cáo RSL</option>
                <option value="TAN_CUT">Tân — Ghi nhận cắt liệu</option>
                <option value="CLAIMS">Claims — Khách hàng</option>
                <option value="CFA">CFA — Phiếu kiểm hàng AQL</option>
                <option value="CAP">CAP — Báo cáo CAP</option>
                <option value="RECYCLE">Tái chế — Tổng hợp tái chế</option>
                <option value="ALL">⚠️ TOÀN BỘ dữ liệu giao dịch (giữ nguyên 15 tài khoản &amp; mã lỗi)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-700">Từ ngày (tùy chọn)</label>
              <input
                type="date"
                value={delFrom}
                onChange={(e) => {
                  setDelFrom(e.target.value);
                  setDelPreview(null);
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-700">Đến ngày (tùy chọn)</label>
              <input
                type="date"
                value={delTo}
                onChange={(e) => {
                  setDelTo(e.target.value);
                  setDelPreview(null);
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={delBusy}
              onClick={checkBulkDelete}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Kiểm tra số lượng sẽ xóa
            </button>
            <button
              type="button"
              disabled={delBusy}
              onClick={executeBulkDelete}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" /> Xóa dữ liệu đã chọn
            </button>
            {delPreview && (
              <span className="rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900">
                Tìm thấy {delPreview.matchedCount} bản ghi khớp ({Object.entries(delPreview.breakdown).map(([k, v]) => `${k}: ${v}`).join(" · ") || "0"})
              </span>
            )}
          </div>

          {delMsg && (
            <div
              className={`mt-3 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                delMsg.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-100 text-rose-800"
              }`}
            >
              {delMsg.text}
            </div>
          )}
        </div>
      )}

      {/* Admin Backup / Restore / Google Drive 5 TB */}
      {isAdmin && (
        <div className="rounded-2xl border border-[#008744]/25 bg-emerald-50/40 p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-[#065f46]">
                Sao lưu &amp; Khôi phục dữ liệu (Google Drive 5 TB)
              </h2>
              <p className="text-xs text-slate-600">
                Tự động sao lưu mỗi <strong>30 phút</strong> khi có thay đổi (qua trigger Apps Script trong <code>docs/GOOGLE_DRIVE_SCRIPT.gs</code> + tự đẩy nền mỗi khung 30 phút) và dự phòng hằng ngày lúc 23:00.
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <a
              href="/api/admin/backup"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-[#008744]" /> Tải Backup JSON về máy
            </a>
            <button
              type="button"
              disabled={bkBusy}
              onClick={backupToGDrive}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#008744] px-4 py-2 text-xs font-bold text-white hover:bg-[#15803d] disabled:opacity-50"
            >
              {bkBusy ? "Đang xử lý..." : "Sao lưu lên Google Drive ngay"}
            </button>
            <button
              type="button"
              disabled={bkBusy}
              onClick={offloadPhotosToGDrive}
              className="inline-flex items-center gap-1.5 rounded-xl border border-orange-300 bg-orange-50 px-4 py-2 text-xs font-bold text-[#c2410c] hover:bg-orange-100 disabled:opacity-50"
            >
              Chuyển ảnh cũ sang Google Drive
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-blue-300 bg-blue-50 px-4 py-2 text-xs font-bold text-blue-800 hover:bg-blue-100">
              Khôi phục từ file Backup (.json)
              <input
                type="file"
                accept=".json,application/json"
                disabled={bkBusy}
                onChange={handleRestoreFile}
                className="sr-only"
              />
            </label>
          </div>

          {bkMsg && (
            <div
              className={`mt-3 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                bkMsg.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-100 text-rose-800"
              }`}
            >
              {bkMsg.text}{" "}
              {bkMsg.url && (
                <a href={bkMsg.url} target="_blank" rel="noreferrer" className="ml-1 underline">
                  Mở trên Drive
                </a>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
