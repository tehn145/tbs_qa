"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, Lock, LogIn, Mail, MapPin, ShieldCheck } from "lucide-react";

const DEMO_ACCOUNTS = [
  {
    role: "Ngô Kim Thành — Admin (Toàn quyền + Log ALL)",
    email: "admin@tbsgroup.vn",
    desc: "Cao nhất · Quản lý tài khoản · Xem Log cả PGĐ",
    avatar: "/images/admin-profile.jpg",
  },
  {
    role: "Nguyễn Thị Tâm — PGĐ QLCL WWW",
    email: "tam.nt@tbsgroup.vn",
    desc: "Dashboard · KPI · LAB · CAP · Tái chế · 6 Sigma · AI",
    avatar: "/images/deputy-director-white.jpg",
  },
  {
    role: "Trần Hoài Bảo — TP HTQLCL",
    email: "bao.th@tbsgroup.vn",
    desc: "CHỈ cấp quyền Claim khách hàng (/claims)",
    avatar: "",
  },
  {
    role: "Trần Kim Thoa — QA Mẫu (Gò - May + CFA)",
    email: "thoa.tk@tbsgroup.vn",
    desc: "Báo cáo May (3 tổ) · Gò (1 tổ) · CFA Kiểm hàng",
    avatar: "",
  },
  {
    role: "Vũ Thị Điệp — QA Đầu vào (Chặt - Cán - In/Ép)",
    email: "diep.vt@tbsgroup.vn",
    desc: "Báo cáo Chặt · Cán dán · Tổ In-Ép",
    avatar: "",
  },
  {
    role: "Lê Trường Vũ — TP LAB Test WWW",
    email: "vu.lt@tbsgroup.vn",
    desc: "Quản lý 4 phòng LAB (3.1, 3.2, T2, T3–T4)",
    avatar: "",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("tam.nt@tbsgroup.vn");
  const [password, setPassword] = useState("Tbs@2026");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Enforce mandatory Welcome screen before Login on every fresh session/visit
  useEffect(() => {
    try {
      if (sessionStorage.getItem("tbs_welcome_seen") !== "1") {
        router.replace("/");
      }
    } catch {
      // ignore storage errors
    }
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Đăng nhập thất bại");
        return;
      }
      router.push(data.redirectTo || "/dashboard");
      router.refresh();
    } catch {
      setError("Không kết nối được máy chủ.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="grid min-h-screen w-full grid-cols-1 bg-[#f8fafc] lg:grid-cols-12">
      <section className="relative flex min-h-[280px] flex-col justify-between overflow-hidden bg-gradient-to-br from-[#008744] via-[#15803d] to-[#ea580c] p-6 sm:p-8 lg:col-span-6 xl:col-span-7 lg:min-h-screen lg:p-10">
        <img
          src="/images/hq-campus.png"
          alt="Trụ sở chính và Trung tâm Giày Mẫu TBS Group"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#0f172a]/90 via-[#0f172a]/50 to-[#0f172a]/30" />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-3 rounded-xl border border-white/25 bg-white/95 px-4 py-2.5 shadow-lg backdrop-blur-md">
            <img src="/images/tbs-logo.png" alt="Logo TBS Group" className="h-8 w-auto object-contain" />
            <div className="hidden border-l border-slate-200 pl-3 sm:block">
              <div className="text-xs font-extrabold tracking-wide text-[#0f172a]">TBS GROUP</div>
              <div className="text-[10px] font-semibold tracking-wider text-[#008744]">QA · SAMPLE CENTER · LAB</div>
            </div>
          </div>

          <Link href="/" className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-[#0f172a]/50 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-md hover:bg-[#0f172a]/75">
            <ArrowLeft className="h-3.5 w-3.5" /> Welcome
          </Link>
        </div>

        <div className="relative z-10 mt-10 max-w-xl rounded-2xl border border-white/20 bg-[#0f172a]/65 p-6 text-white shadow-2xl backdrop-blur-md">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-[#008744] px-3 py-1 text-[11px] font-bold">
            <ShieldCheck className="h-3.5 w-3.5" />
            HỆ THỐNG QA &amp; LAB — ENTERPRISE v2.0
          </div>
          <h1 className="font-display text-2xl leading-snug font-bold tracking-tight sm:text-3xl">
            HỆ THỐNG KIỂM SOÁT CHẤT LƯỢNG QA — TRỤ SỞ CHÍNH · TRUNG TÂM GIÀY MẪU
          </h1>
          <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-white/90 sm:text-sm">
            <MapPin className="h-4 w-4 shrink-0 text-[#f59e0b]" />
            5A Xuyên Á, Dĩ An Ward, Ho Chi Minh City
          </p>
        </div>
      </section>

      <section className="flex flex-col justify-between bg-white p-6 sm:p-8 lg:col-span-6 xl:col-span-5">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-[#ecfdf5] px-3 py-1 text-[11px] font-bold text-[#065f46]">15 tài khoản cấp phát</span>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569]">
            <span className="h-2 w-2 rounded-full bg-[#15803d]" /> Trực tuyến
          </span>
        </div>

        <div className="mx-auto my-auto w-full max-w-md py-6">
          <header className="mb-5">
            <h2 className="font-display text-2xl font-bold text-[#0f172a]">Đăng nhập hệ thống</h2>
            <p className="mt-1 text-sm text-[#475569]">Điều hướng tự động theo đúng vai trò (Admin / PGĐ / Claims / QA / LAB).</p>
          </header>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0f172a]">Email nội bộ</label>
              <div className="relative flex items-center">
                <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#475569]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="touch-target w-full rounded-xl border border-[#cbd5e1] bg-white py-2.5 pr-4 pl-10 text-sm outline-none focus:border-[#008744] focus:ring-4 focus:ring-[#008744]/15"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0f172a]">Mật khẩu</label>
              <div className="relative flex items-center">
                <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#475569]" />
                <input
                  type={showPass ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="touch-target w-full rounded-xl border border-[#cbd5e1] bg-white py-2.5 pr-11 pl-10 text-sm outline-none focus:border-[#008744] focus:ring-4 focus:ring-[#008744]/15"
                />
                <button type="button" onClick={() => setShowPass((s) => !s)} className="absolute right-3 p-1 text-[#475569]">
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && <div className="rounded-xl border border-rose-200 bg-[#fef2f2] px-3.5 py-2 text-xs font-semibold text-[#991b1b]">{error}</div>}

            <button
              type="submit"
              disabled={loading}
              className="touch-target flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#008744] to-[#15803d] py-3 text-sm font-bold text-white shadow-md hover:from-[#15803d] hover:to-[#ea580c] disabled:opacity-60"
            >
              {loading ? "Đang xác thực..." : "Đăng nhập hệ thống"} <LogIn className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-5 border-t border-[#e2e8f0] pt-4">
            <div className="mb-2 text-[11px] font-bold tracking-wider text-[#475569] uppercase">
              Chọn nhanh tài khoản (Mật khẩu: Tbs@2026)
            </div>
            <div className="max-h-[260px] space-y-1.5 overflow-y-auto pr-1">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword("Tbs@2026");
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                    email === acc.email ? "border-[#008744] bg-[#ecfdf5]/70" : "border-[#e2e8f0] hover:bg-[#f8fafc]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {acc.avatar ? (
                      <img src={acc.avatar} alt={acc.role} className="h-8 w-8 shrink-0 rounded-full border border-[#008744]/30 bg-white object-cover object-top" />
                    ) : (
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-[#065f46]">
                        {acc.email.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-[#0f172a]">{acc.role}</div>
                      <div className="truncate text-[10px] text-[#475569]">{acc.desc}</div>
                    </div>
                  </div>
                  <span className="shrink-0 text-[10px] font-bold text-[#008744]">Chọn</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <footer className="flex items-center justify-center gap-2.5 border-t border-[#e2e8f0] pt-3 text-xs text-[#475569]">
          <img src="/images/admin-profile.jpg" alt="Ngô Kim Thành" className="h-6 w-6 rounded-full border border-[#008744]/30 bg-white object-cover object-center" />
          <span>Product by <strong className="text-[#0f172a]">Kĩ sư Ngô Kim Thành</strong> — Admin / AI QMS</span>
        </footer>
      </section>
    </main>
  );
}
