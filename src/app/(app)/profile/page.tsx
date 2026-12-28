"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Eye, EyeOff, KeyRound, Mail, ShieldCheck, User } from "lucide-react";
import { formatDateTimeVi } from "@/lib/format";
import { ROLE_LABELS, type SafeUser } from "@/types/qms";

export default function ProfilePage() {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setUser(d.user))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (newPassword.length < 6) {
      setError("Mật khẩu mới phải có tối thiểu 6 ký tự.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Không thể đổi mật khẩu.");
        return;
      }
      setUser((prev) => (prev ? { ...prev, passwordChangedAt: json.passwordChangedAt } : prev));
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess("Đã đổi mật khẩu thành công! Ghi nhận trong nhật ký bảo mật hệ thống.");
    } catch {
      setError("Không kết nối được máy chủ.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="font-display flex items-center gap-2 text-2xl font-bold text-[#0f172a]">
          <User className="h-6 w-6 text-[#008744]" /> Hồ sơ cá nhân &amp; Đổi mật khẩu
        </h1>
        <p className="text-sm text-[#475569]">
          Quản lý thông tin tài khoản nội bộ TBS Group — Trung tâm Giày Mẫu.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-12">
        {/* Profile Summary */}
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs md:col-span-5">
          <div className="flex flex-col items-center text-center">
            {user?.avatarUrl ? (
              <div className="rounded-full bg-gradient-to-br from-[#008744] via-[#f59e0b] to-[#ea580c] p-[3px]">
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  className="h-24 w-24 rounded-full border-2 border-white bg-white object-cover object-top"
                />
              </div>
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[#ecfdf5] text-2xl font-extrabold text-[#008744] ring-4 ring-[#008744]/15">
                {user?.fullName.split(" ").slice(-1)[0]?.[0] || "U"}
              </div>
            )}
            <h2 className="font-display mt-3 text-lg font-bold text-[#0f172a]">{user?.fullName || "—"}</h2>
            {user?.title && <p className="text-xs font-medium text-[#475569]">{user.title}</p>}
            {user && (
              <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#ecfdf5] px-3 py-1 text-[11px] font-bold text-[#065f46]">
                <ShieldCheck className="h-3.5 w-3.5" /> {ROLE_LABELS[user.role]}
              </span>
            )}
          </div>

          <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#64748b]">Mã nhân viên</span>
              <span className="font-mono font-bold text-[#0f172a]">{user?.employeeCode || (user?.isGuest ? "Khách (Guest)" : "—")}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[#64748b]">
                <Mail className="h-3.5 w-3.5" /> Email
              </span>
              <span className="truncate font-semibold text-[#0f172a]">{user?.email || "—"}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#64748b]">Trạng thái mật khẩu</span>
              <span className={`font-bold ${user?.passwordChangedAt ? "text-[#008744]" : "text-[#ea580c]"}`}>
                {user?.passwordChangedAt ? "Đã đổi riêng" : "Mật khẩu gốc"}
              </span>
            </div>
            {user?.passwordChangedAt && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#64748b]">Đổi lần cuối</span>
                <span className="font-medium text-[#475569]">{formatDateTimeVi(user.passwordChangedAt)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Change Password Form */}
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs md:col-span-7">
          <h3 className="font-display flex items-center gap-2 text-base font-bold text-[#0f172a]">
            <KeyRound className="h-5 w-5 text-[#ea580c]" /> Đổi mật khẩu đăng nhập
          </h3>
          <p className="mt-1 text-xs text-[#475569]">
            Nếu quên mật khẩu, vui lòng liên hệ Admin (Ngô Kim Thành) để được khôi phục về mật khẩu gốc.
          </p>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0f172a]">Mật khẩu hiện tại</label>
              <div className="relative">
                <input
                  type={showCurrent ? "text" : "password"}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="touch-target w-full rounded-xl border border-slate-200 px-3.5 py-2.5 pr-10 text-sm outline-none focus:border-[#008744] focus:ring-2 focus:ring-[#008744]/15"
                />
                <button type="button" onClick={() => setShowCurrent((v) => !v)} className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400">
                  {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0f172a]">Mật khẩu mới (tối thiểu 6 ký tự)</label>
              <div className="relative">
                <input
                  type={showNew ? "text" : "password"}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="touch-target w-full rounded-xl border border-slate-200 px-3.5 py-2.5 pr-10 text-sm outline-none focus:border-[#008744] focus:ring-2 focus:ring-[#008744]/15"
                />
                <button type="button" onClick={() => setShowNew((v) => !v)} className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400">
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0f172a]">Xác nhận mật khẩu mới</label>
              <input
                type={showNew ? "text" : "password"}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="touch-target w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#008744] focus:ring-2 focus:ring-[#008744]/15"
              />
            </div>

            {error && <div className="rounded-xl border border-rose-200 bg-[#fef2f2] px-3.5 py-2.5 text-xs font-semibold text-[#991b1b]">{error}</div>}
            {success && (
              <div className="flex items-center gap-2 rounded-xl border border-[#008744]/25 bg-[#ecfdf5] px-3.5 py-2.5 text-xs font-semibold text-[#065f46]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#008744]" />
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="touch-target inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#008744] py-3 text-sm font-bold text-white shadow-sm hover:bg-[#15803d] disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" />
              {saving ? "Đang cập nhật..." : "Cập nhật mật khẩu mới"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
