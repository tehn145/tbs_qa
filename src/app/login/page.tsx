"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, Lock, LogIn, Mail, MapPin, ShieldCheck, Sparkles } from "lucide-react";

const QUALITY_TICKER = [
  "KPI RFT ≥ 98%",
  "ISO 2859-1 AQL",
  "6 Sigma DMAIC",
  "Zero NQC 2027",
  "Block Rate ≤ 2%",
  "OV ≥ 4.5★",
  "LAB Testing",
  "Smart CAPA",
];

const TBS_BG_IMAGES = [
  "/images/tbs-1.jpg?v=20261225",
  "/images/tbs-2.jpg?v=20261225",
];

let lastLoginBgRotateAt = 0;
let lastLoginBgIdx = 0;

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [bgIdx, setBgIdx] = useState(0);
  const bgSrc = TBS_BG_IMAGES[bgIdx];

  // Enforce mandatory Welcome screen before Login and rotate background once per actual visit
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("timeout") === "1") {
        setError("Phiên làm việc đã tự động đăng xuất sau 45 phút không có hoạt động.");
        sessionStorage.setItem("tbs_welcome_seen", "1");
      } else if (sessionStorage.getItem("tbs_welcome_seen") !== "1") {
        router.replace("/");
        return;
      }

      if (Date.now() - lastLoginBgRotateAt > 1500) {
        const saved = Number(localStorage.getItem("tbs_login_bg_idx") || "0");
        const idx = Number.isFinite(saved) && saved >= 0 ? saved % TBS_BG_IMAGES.length : 0;
        lastLoginBgRotateAt = Date.now();
        lastLoginBgIdx = idx;
        setBgIdx(idx);
        localStorage.setItem("tbs_login_bg_idx", String((idx + 1) % TBS_BG_IMAGES.length));
      } else {
        setBgIdx(lastLoginBgIdx);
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
          src={bgSrc}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-2xl"
        />
        <img
          src={bgSrc}
          alt="Trụ sở chính TBS Group — HEAD OFFICE"
          className="absolute inset-0 h-full w-full object-contain object-center transition-opacity duration-500"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#0f172a]/85 via-[#0f172a]/40 to-[#0f172a]/20" />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-3 rounded-xl border border-white/25 bg-white/95 px-4 py-2.5 shadow-lg backdrop-blur-md">
            <img src="/images/tbs-logo.png" alt="Logo TBS Group" className="h-8 w-auto object-contain" />
            <div className="hidden border-l border-slate-200 pl-3 sm:block">
              <div className="text-xs font-extrabold tracking-wide text-[#0f172a]">TBS GROUP</div>
              <div className="text-[10px] font-semibold tracking-wider text-[#008744]">QA · SAMPLE CENTER · LAB</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = (bgIdx + 1) % TBS_BG_IMAGES.length;
                lastLoginBgIdx = next;
                lastLoginBgRotateAt = Date.now();
                setBgIdx(next);
                try {
                  localStorage.setItem("tbs_login_bg_idx", String((next + 1) % TBS_BG_IMAGES.length));
                } catch {
                  // ignore storage errors
                }
              }}
              aria-label={`Đổi hình nền (${bgIdx + 1}/${TBS_BG_IMAGES.length})`}
              title="Nhấn để chuyển ảnh TBS 1 / 2"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-[#0f172a]/50 px-3 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-[#0f172a]/75"
            >
              <span className="flex items-center gap-1">
                {TBS_BG_IMAGES.map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 w-1.5 rounded-full transition-colors ${i === bgIdx ? "bg-[#4ade80]" : "bg-white/40"}`}
                  />
                ))}
              </span>
              <span className="tabular-nums">{bgIdx + 1}/{TBS_BG_IMAGES.length}</span>
            </button>

            <Link href="/" className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-[#0f172a]/50 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-md hover:bg-[#0f172a]/75">
              <ArrowLeft className="h-3.5 w-3.5" /> Welcome
            </Link>
          </div>
        </div>

        <div className="relative z-10 mt-10 max-w-xl rounded-2xl border border-white/20 bg-[#0f172a]/60 p-6 text-white shadow-2xl backdrop-blur-md">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-[#008744] px-3 py-1 text-[11px] font-bold">
            <ShieldCheck className="h-3.5 w-3.5" />
            HỆ THỐNG QA &amp; LAB — ENTERPRISE v2.0
          </div>
          <h1 className="font-display text-2xl leading-snug font-bold tracking-tight sm:text-3xl">
            HỆ THỐNG KIỂM SOÁT CHẤT LƯỢNG QA — TRỤ SỞ CHÍNH · TRUNG TÂM GIÀY MẪU
          </h1>
          <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-white/90 sm:text-sm">
            <MapPin className="h-4 w-4 shrink-0 text-[#f59e0b]" />
            5A Đường Đỗ Mười, Phường Dĩ An, Thành phố Hồ Chí Minh
          </p>
        </div>
      </section>

      <section className="flex flex-col justify-between bg-white p-6 sm:p-8 lg:col-span-6 xl:col-span-5">
        <div className="flex items-center justify-end">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ecfdf5] px-3 py-1 text-xs font-semibold text-[#065f46]">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#008744] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#15803d]" />
            </span>
            Trực tuyến
          </span>
        </div>

        <div className="mx-auto my-auto w-full max-w-md pt-1 pb-8">
          <div className="mb-9 flex items-center justify-center gap-5 rounded-2xl border border-slate-100 bg-slate-50/70 px-5 py-3.5 shadow-2xs">
            <img
              src="/images/tbs-logo.png"
              alt="Logo TBS Group"
              className="h-11 w-auto object-contain"
            />
            <span className="h-8 w-px bg-slate-300/80" aria-hidden="true" />
            <img
              src="/images/www-logo.png"
              alt="Logo Chuỗi WWW"
              className="h-11 w-auto object-contain"
            />
          </div>
          <header className="mb-6 text-center">
            <h2 className="font-display text-2xl font-bold text-[#0f172a]">Đăng nhập hệ thống</h2>
            <p className="mt-1.5 text-sm text-[#475569]">Vui lòng nhập tài khoản nội bộ TBS Group để bắt đầu làm việc.</p>
          </header>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0f172a]">Email nội bộ</label>
              <div className="relative flex items-center">
                <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#475569]" />
                <input
                  type="email"
                  required
                  placeholder="ten.ho@tbsgroup.vn"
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
                  placeholder="Nhập mật khẩu"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="touch-target w-full rounded-xl border border-[#cbd5e1] bg-white py-2.5 pr-11 pl-10 text-sm outline-none focus:border-[#008744] focus:ring-4 focus:ring-[#008744]/15"
                />
                <button type="button" onClick={() => setShowPass((s) => !s)} className="absolute right-3 p-1 text-[#475569]" aria-label="Hiện/ẩn mật khẩu">
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && <div className="rounded-xl border border-rose-200 bg-[#fef2f2] px-3.5 py-2 text-xs font-semibold text-[#991b1b]">{error}</div>}

            <button
              type="submit"
              disabled={loading}
              className="touch-target flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#008744] to-[#15803d] py-3 text-sm font-bold text-white shadow-md transition hover:from-[#15803d] hover:to-[#ea580c] disabled:opacity-60"
            >
              {loading ? "Đang xác thực..." : "Đăng nhập hệ thống"} <LogIn className="h-4 w-4" />
            </button>
          </form>

          {/* Animated Quality Pulse Showcase replacing quick account list */}
          <div className="mt-8 overflow-hidden rounded-2xl border border-[#e2e8f0] bg-gradient-to-br from-[#f8fafc] via-[#ecfdf5]/60 to-[#fff7ed]/60 p-4 shadow-xs">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-[#008744]/10 text-[#008744]">
                  <span className="animate-pulse-ring absolute inset-0 rounded-xl border-2 border-[#008744]/40" />
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#0f172a]">TBS Quality Excellence</div>
                  <div className="text-[11px] font-medium text-[#475569]">Giám sát chất lượng số hóa 24/7</div>
                </div>
              </div>

              {/* Animated mini equalizer bars representing live QA telemetry */}
              <div className="flex h-7 items-end gap-1" aria-hidden="true">
                {[0, 0.25, 0.5, 0.15, 0.4, 0.65].map((delay, idx) => (
                  <span
                    key={idx}
                    style={{ animationDelay: `${delay}s` }}
                    className={`animate-bar-beat w-1.5 rounded-full ${
                      idx % 3 === 0 ? "h-7 bg-[#008744]" : idx % 3 === 1 ? "h-5 bg-[#f59e0b]" : "h-6 bg-[#15803d]"
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="mt-3 overflow-hidden border-t border-[#e2e8f0]/80 pt-3">
              <div className="animate-tbs-marquee gap-2">
                {[...QUALITY_TICKER, ...QUALITY_TICKER].map((item, i) => (
                  <span
                    key={i}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#e2e8f0] bg-white px-3 py-1 text-[10px] font-bold text-[#065f46] shadow-xs"
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${i % 2 === 0 ? "bg-[#008744]" : "bg-[#ea580c]"}`} />
                    {item}
                  </span>
                ))}
              </div>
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
