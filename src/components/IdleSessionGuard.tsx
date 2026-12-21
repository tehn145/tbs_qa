"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, LogOut } from "lucide-react";

const IDLE_TIMEOUT_MS = 45 * 60 * 1000; // 45 minutes
const WARN_BEFORE_MS = 60 * 1000; // warn 1 minute before logout
const STORAGE_KEY = "tbs_qms_last_activity";

export function IdleSessionGuard() {
  const router = useRouter();
  const [warnSeconds, setWarnSeconds] = useState<number | null>(null);
  const lastWriteRef = useRef(0);
  const loggingOutRef = useRef(false);

  const touchActivity = useCallback((force = false) => {
    const now = Date.now();
    if (!force && now - lastWriteRef.current < 5000) return;
    lastWriteRef.current = now;
    try {
      localStorage.setItem(STORAGE_KEY, String(now));
    } catch {
      // ignore storage errors
    }
    setWarnSeconds(null);
  }, []);

  const performAutoLogout = useCallback(async () => {
    if (loggingOutRef.current) return;
    loggingOutRef.current = true;
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "AUTO_LOGOUT_45M" }),
      });
    } catch {
      // ignore network error
    }
    try {
      sessionStorage.setItem("tbs_welcome_seen", "1");
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    router.replace("/login?timeout=1");
    router.refresh();
  }, [router]);

  useEffect(() => {
    touchActivity(true);
    const events: Array<keyof WindowEventMap> = ["mousemove", "mousedown", "keydown", "touchstart", "scroll", "click"];
    const handler = () => touchActivity(false);
    events.forEach((ev) => window.addEventListener(ev, handler, { passive: true }));

    const timer = setInterval(() => {
      let last = lastWriteRef.current;
      try {
        const stored = Number(localStorage.getItem(STORAGE_KEY) || "0");
        if (stored > last) last = stored;
      } catch {
        // ignore
      }
      const elapsed = Date.now() - last;
      const remaining = IDLE_TIMEOUT_MS - elapsed;
      if (remaining <= 0) {
        clearInterval(timer);
        performAutoLogout();
      } else if (remaining <= WARN_BEFORE_MS) {
        setWarnSeconds(Math.ceil(remaining / 1000));
      } else {
        setWarnSeconds(null);
      }
    }, 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, handler));
      clearInterval(timer);
    };
  }, [performAutoLogout, touchActivity]);

  if (warnSeconds === null) return null;

  return (
    <div className="no-print fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-sm rounded-2xl border border-amber-200 bg-white p-6 text-center shadow-2xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#fef3c7] text-[#ea580c]">
          <Clock className="h-6 w-6" />
        </div>
        <h3 className="font-display mt-3 text-lg font-bold text-[#0f172a]">Sắp tự động đăng xuất</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
          Phiên làm việc đã không hoạt động gần 45 phút. Hệ thống sẽ tự đăng xuất sau{" "}
          <strong className="text-[#dc2626] tabular-nums">{warnSeconds} giây</strong> để bảo mật tài khoản.
        </p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={performAutoLogout}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-bold text-[#475569] hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" /> Đăng xuất
          </button>
          <button
            type="button"
            onClick={() => touchActivity(true)}
            className="flex-1 rounded-xl bg-[#008744] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#15803d]"
          >
            Tiếp tục làm việc
          </button>
        </div>
      </div>
    </div>
  );
}
