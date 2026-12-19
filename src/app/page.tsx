"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, MapPin, Sparkles } from "lucide-react";

export default function WelcomePage() {
  const router = useRouter();
  const [seconds, setSeconds] = useState(10);

  const goLogin = () => {
    try {
      sessionStorage.setItem("tbs_welcome_seen", "1");
    } catch {
      // ignore storage errors
    }
    router.replace("/login");
  };

  useEffect(() => {
    try {
      sessionStorage.removeItem("tbs_welcome_seen");
    } catch {
      // ignore
    }
    const interval = setInterval(() => {
      setSeconds((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    const redirectTimer = setTimeout(() => {
      try {
        sessionStorage.setItem("tbs_welcome_seen", "1");
      } catch {
        // ignore
      }
      router.replace("/login");
    }, 10000);

    return () => {
      clearInterval(interval);
      clearTimeout(redirectTimer);
    };
  }, [router]);

  return (
    <main className="relative flex min-h-screen w-full flex-col items-center justify-between overflow-hidden bg-[#f8fafc] px-4 py-6 sm:px-6 sm:py-8">
      {/* Ambient TBS Green & Amber-Orange radial aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-36 -left-36 h-[420px] w-[420px] rounded-full bg-[#ecfdf5] opacity-90 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -right-36 -bottom-36 h-[420px] w-[420px] rounded-full bg-[#fef3c7] opacity-80 blur-3xl"
      />

      {/* Top Brand Pill with official TBS Group Logo */}
      <header className="fade-up-1 relative z-10 flex flex-wrap items-center justify-center gap-2.5 rounded-full border border-[#e2e8f0] bg-white/95 px-5 py-2 shadow-sm backdrop-blur-md">
        <img src="/images/tbs-logo.png" alt="Logo TBS Group" className="h-7 w-auto object-contain" />
        <span className="h-4 w-px bg-slate-200" aria-hidden="true" />
        <span className="text-xs font-bold tracking-wide text-[#0f172a]">
          TRỤ SỞ CHÍNH · TRUNG TÂM GIÀY MẪU
        </span>
        <span className="h-1.5 w-1.5 rounded-full bg-[#008744]" aria-hidden="true" />
        <span className="text-[11px] font-semibold text-[#008744]">QMS ENTERPRISE</span>
      </header>

      {/* Center Apple iPhone-Style 10s Handwritten "Welcome" Hero */}
      <section className="relative z-10 my-auto flex w-full max-w-4xl flex-col items-center gap-6 py-6 text-center">
        {/* Realistic smooth single-stroke cursive "Welcome" drawn slowly over 10 seconds */}
        <div className="relative w-full max-w-[540px] overflow-hidden px-4 py-2">
          <svg
            className="mx-auto h-auto w-full"
            viewBox="0 0 540 130"
            fill="none"
            role="img"
            aria-label="Welcome"
          >
            <defs>
              <linearGradient id="tbsWelcomeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#008744" />
                <stop offset="45%" stopColor="#15803D" />
                <stop offset="78%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#EA580C" />
              </linearGradient>
              <filter id="softGlow" x="-10%" y="-20%" width="120%" height="140%">
                <feGaussianBlur stdDeviation="2.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Faint ghost guide underneath */}
            <path
              d="M28 32 C38 82, 54 106, 68 104 C82 102, 92 48, 102 44 C112 48, 124 102, 138 104 C154 106, 174 52, 184 22
                 C186 58, 170 86, 192 88 C212 90, 230 70, 224 56 C218 44, 194 52, 192 74 C190 96, 212 104, 234 90
                 C252 78, 266 36, 268 18 C270 46, 260 88, 274 96 C286 102, 302 74, 318 60
                 C332 48, 304 54, 302 76 C300 96, 324 102, 342 84
                 C356 70, 368 56, 356 54 C342 52, 336 74, 342 90 C348 102, 372 98, 382 76 C388 62, 374 52, 362 56
                 C376 62, 388 58, 396 58 L396 96 C396 74, 412 56, 424 62 C432 66, 430 82, 428 96 C428 74, 444 56, 456 62 C464 66, 462 84, 460 96
                 C462 88, 474 72, 488 62 C504 50, 514 60, 502 68 C488 76, 474 66, 476 84 C478 100, 504 102, 524 80"
              stroke="#E2E8F0"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Animated Apple iPhone-style 10s stroke */}
            <path
              pathLength="1"
              className="welcome-stroke-path"
              d="M28 32 C38 82, 54 106, 68 104 C82 102, 92 48, 102 44 C112 48, 124 102, 138 104 C154 106, 174 52, 184 22
                 C186 58, 170 86, 192 88 C212 90, 230 70, 224 56 C218 44, 194 52, 192 74 C190 96, 212 104, 234 90
                 C252 78, 266 36, 268 18 C270 46, 260 88, 274 96 C286 102, 302 74, 318 60
                 C332 48, 304 54, 302 76 C300 96, 324 102, 342 84
                 C356 70, 368 56, 356 54 C342 52, 336 74, 342 90 C348 102, 372 98, 382 76 C388 62, 374 52, 362 56
                 C376 62, 388 58, 396 58 L396 96 C396 74, 412 56, 424 62 C432 66, 430 82, 428 96 C428 74, 444 56, 456 62 C464 66, 462 84, 460 96
                 C462 88, 474 72, 488 62 C504 50, 514 60, 502 68 C488 76, 474 66, 476 84 C478 100, 504 102, 524 80"
              stroke="url(#tbsWelcomeGrad)"
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              filter="url(#softGlow)"
            />
          </svg>
          <div
            aria-hidden="true"
            className="light-sweep-bar pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-white/80 to-transparent"
          />
        </div>

        {/* Dual Featured Portraits: PGĐ QLCL Nguyễn Thị Tâm (nền trắng) & Kĩ sư Ngô Kim Thành (Admin) */}
        <div className="fade-up-1 grid w-full max-w-2xl grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="rounded-3xl bg-gradient-to-br from-[#008744] via-[#f59e0b] to-[#ea580c] p-[2px] shadow-lg shadow-emerald-900/10">
            <div className="flex h-full flex-col items-center rounded-[22px] bg-white/95 p-5 backdrop-blur-md">
              <div className="relative h-36 w-36 overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-inner sm:h-40 sm:w-40">
                <img
                  src="/images/deputy-director-white.jpg"
                  alt="Bà Nguyễn Thị Tâm — PGĐ QLCL WWW TBS Group"
                  className="h-full w-full object-cover object-top"
                />
                <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-full border border-[#e2e8f0] bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-[#065f46] shadow-sm">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#008744]" />
                  PGĐ QLCL
                </span>
              </div>
              <div className="mt-3.5 text-sm font-bold text-[#0f172a]">
                Bà <span className="text-[#008744]">NGUYỄN THỊ TÂM</span>
              </div>
              <span className="mt-1 rounded-full border border-[#f59e0b]/30 bg-[#fef3c7] px-3 py-0.5 text-[11px] font-bold text-[#92400e]">
                PGĐ QUẢN LÝ CHẤT LƯỢNG WWW
              </span>
            </div>
          </div>

          <div className="rounded-3xl bg-gradient-to-br from-[#008744] via-[#15803d] to-[#f59e0b] p-[2px] shadow-lg shadow-emerald-900/10">
            <div className="flex h-full flex-col items-center rounded-[22px] bg-white/95 p-5 backdrop-blur-md">
              <div className="relative h-36 w-36 overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-inner sm:h-40 sm:w-40">
                <img
                  src="/images/admin-profile.jpg"
                  alt="Kĩ sư Ngô Kim Thành — Admin / AI QMS"
                  className="h-full w-full object-cover object-center"
                />
                <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-full border border-[#e2e8f0] bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-[#0f172a] shadow-sm">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#ea580c]" />
                  ADMIN · AI
                </span>
              </div>
              <div className="mt-3.5 text-sm font-bold text-[#0f172a]">
                Product by <span className="text-[#008744]">KĨ SƯ. NGÔ KIM THÀNH</span>
              </div>
              <span className="mt-1 rounded-full border border-[#008744]/20 bg-[#ecfdf5] px-3 py-0.5 text-[11px] font-bold text-[#065f46]">
                KĨ SƯ TRÍ TUỆ NHÂN TẠO
              </span>
            </div>
          </div>
        </div>

        {/* 10s Progress & CTA */}
        <div className="fade-up-3 flex w-full max-w-sm flex-col items-center gap-3">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div className="welcome-progress-bar h-full rounded-full bg-gradient-to-r from-[#008744] via-[#f59e0b] to-[#ea580c]" />
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold text-[#475569]">
            <Sparkles className="h-3.5 w-3.5 text-[#f59e0b]" />
            <span className="tabular-nums">
              Tự động chuyển sang Đăng nhập sau <strong>{seconds} giây</strong>...
            </span>
          </div>

          <button
            type="button"
            onClick={goLogin}
            className="touch-target group inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#008744] to-[#15803d] px-7 py-3 text-sm font-bold text-white shadow-lg shadow-[#008744]/25 transition hover:from-[#15803d] hover:to-[#ea580c]"
          >
            Đăng nhập ngay
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </button>
        </div>
      </section>

      <footer className="relative z-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-medium text-[#475569]">
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5 text-[#008744]" />
          5A Xuyên Á, Dĩ An Ward, Ho Chi Minh City
        </span>
        <span aria-hidden="true">·</span>
        <span>TBS Group Quality Excellence</span>
      </footer>
    </main>
  );
}
