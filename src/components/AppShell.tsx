"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Award,
  BarChart3,
  Bot,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  FileSpreadsheet,
  FlaskConical,
  FolderKanban,
  Gauge,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Recycle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import type { SafeUser, SmartAlert } from "@/types/qms";
import { ROLE_LABELS } from "@/types/qms";
import { canGuestAccessPath, canGuestView, guestHomePath, isGuestAccount } from "@/lib/guest-access";
import { formatLiveClockVi } from "@/lib/format";
import { listOfflineQueue, removeOfflineItem } from "@/lib/offline-db";
import { IdleSessionGuard } from "@/components/IdleSessionGuard";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  section: string;
  check: (u: SafeUser) => boolean;
}

const LAB_NAV_LABELS: Record<string, string> = {
  LAB_MANAGER: "Quản lý Phòng LAB (3.1 & 3.2)",
  LAB_TAN_CUT: "Hỗ trợ cắt liệu (tùy chọn)",
  LAB_HAI_MERRELL: "Spec Merrell (Color/Complete)",
  LAB_HANG_CAT_SAUCONY: "Spec CAT & Merrell",
  LAB_LONG_PROP65: "KQ 3.2 & Prop 65 (Cd/Pb)",
  LAB_UYEN_31_SLIP: "KQ 3.1 & Slip Test",
  LAB_HIEU_SKU: "Tiến hành Test (Chưa KQ)",
  LAB_HA_COMPOUND_34: "KQ 3.1 / Đế 3.4 / In Ép",
};

const QA_NAV_LABELS: Record<string, string> = {
  QA_DIEP_STOCK: "Kiểm Chi tiết (Chặt/In/Ép/Thêu)",
  QA_HIEN_CFM: "Kiểm Giày CFM (Conform)",
  QA_OAI_MATERIAL: "Kiểm Vật tư (Da/PU/Mesh)",
  QA_THOA_SAMPLE: "Kiểm Mẫu / Mũ / Đế / Gò",
};

const NAV_ITEMS: NavItem[] = [
  { href: "/overview", label: "Giới thiệu & Mục tiêu 2027", icon: Building2, section: "Thông tin & Sự kiện", check: (u) => isGuestAccount(u) ? canGuestView(u, "OVERVIEW") : true },

  { href: "/dashboard", label: "Dashboard Điều hành", icon: LayoutDashboard, section: "Tổng quan & KPI", check: (u) => isGuestAccount(u) ? canGuestView(u, "DASHBOARD") : (u.role === "ADMIN" || u.role === "DIRECTOR") },
  { href: "/rft-realtime", label: "RFT Phân xưởng", icon: Activity, section: "Tổng quan & KPI", check: (u) => isGuestAccount(u) ? canGuestView(u, "RFT_REALTIME") : (u.role === "ADMIN" || u.role === "DIRECTOR") },
  { href: "/six-sigma", label: "Phân tích 6 Sigma", icon: Gauge, section: "Tổng quan & KPI", check: (u) => isGuestAccount(u) ? canGuestView(u, "SIX_SIGMA") : (u.role === "ADMIN" || u.role === "DIRECTOR") },

  { href: "/qc-check", label: "Báo cáo QA", icon: ClipboardCheck, section: "Công việc của tôi", check: (u) => !isGuestAccount(u) && (u.role === "ADMIN" || u.role === "DIRECTOR" || u.role === "QA") },
  { href: "/cfa-audit", label: "CFA Kiểm hàng (AQL)", icon: CheckCircle2, section: "Công việc của tôi", check: (u) => !isGuestAccount(u) && (u.role === "ADMIN" || u.role === "DIRECTOR" || (u.role === "QA" && Boolean(u.canCfa))) },
  { href: "/lab", label: "LAB Testing (3.1 & 3.2)", icon: FlaskConical, section: "Công việc của tôi", check: (u) => isGuestAccount(u) ? canGuestView(u, "LAB_FLOW") : (u.role === "ADMIN" || u.role === "DIRECTOR" || u.role === "LAB_MANAGER" || (u.role === "QA_LAB" && u.taskScope !== "LAB_TAN_CUT")) },
  { href: "/vendors", label: "Đánh giá Nhà cung ứng", icon: Award, section: "Công việc của tôi", check: (u) => isGuestAccount(u) ? (canGuestView(u, "VENDOR_QUALITY") || canGuestView(u, "DASHBOARD") || canGuestView(u, "LAB_FLOW")) : true },
  { href: "/prop65-rsl", label: "Prop 65 · RSL · Cắt liệu", icon: ShieldCheck, section: "Công việc của tôi", check: (u) => isGuestAccount(u) ? canGuestView(u, "PROP65_RSL") : (u.role === "ADMIN" || u.role === "DIRECTOR" || u.role === "LAB_MANAGER" || u.role === "CLAIMS_MANAGER" || u.taskScope === "LAB_LONG_PROP65" || u.taskScope === "LAB_TAN_CUT") },
  { href: "/claims", label: "Claim khách hàng", icon: AlertTriangle, section: "Công việc của tôi", check: (u) => isGuestAccount(u) ? canGuestView(u, "CLAIMS") : (u.role === "ADMIN" || u.role === "DIRECTOR" || u.role === "CLAIMS_MANAGER") },
  { href: "/records", label: "Phiếu kiểm & Nhắc nhở", icon: FolderKanban, section: "Công việc của tôi", check: (u) => isGuestAccount(u) ? (canGuestView(u, "RECORDS_OAI") || canGuestView(u, "RECORDS_ALL") || canGuestView(u, "RECORDS_CFA")) : (u.role === "ADMIN" || u.role === "DIRECTOR" || u.role === "CLAIMS_MANAGER" || u.role === "QA") },
  { href: "/cap", label: "Quản lý CAP", icon: ClipboardList, section: "Nghiệp vụ QA & LAB", check: (u) => isGuestAccount(u) ? canGuestView(u, "CAP") : (u.role === "ADMIN" || u.role === "DIRECTOR") },
  { href: "/recycling", label: "Tổng hợp Tái chế", icon: Recycle, section: "Nghiệp vụ QA & LAB", check: (u) => isGuestAccount(u) ? canGuestView(u, "RECYCLING") : (u.role === "ADMIN" || u.role === "DIRECTOR" || u.taskScope === "QA_THOA_SAMPLE") },
  { href: "/critical-points", label: "Trọng điểm mã giày", icon: Target, section: "Nghiệp vụ QA & LAB", check: (u) => isGuestAccount(u) ? canGuestView(u, "CRITICAL_POINTS") : (u.role === "ADMIN" || u.role === "DIRECTOR" || u.taskScope === "QA_THOA_SAMPLE") },

  { href: "/reports", label: "Báo cáo tổng hợp", icon: FileSpreadsheet, section: "Phân tích chuyên sâu", check: (u) => isGuestAccount(u) ? canGuestView(u, "REPORTS") : (u.role === "ADMIN" || u.role === "DIRECTOR") },
  { href: "/cfa-analytics", label: "Phân tích kiểm hàng", icon: BarChart3, section: "Phân tích chuyên sâu", check: (u) => isGuestAccount(u) ? canGuestView(u, "CFA_ANALYTICS") : (u.role === "ADMIN" || u.role === "DIRECTOR") },
  { href: "/ai-copilot", label: "AI Quality Copilot", icon: Bot, section: "Phân tích chuyên sâu", check: (u) => !isGuestAccount(u) && (u.role === "ADMIN" || u.role === "DIRECTOR") },

  { href: "/profile", label: "Hồ sơ & Đổi mật khẩu", icon: KeyRound, section: "Tài khoản & Quản trị", check: () => true },
  { href: "/admin", label: "Tài khoản & Audit Log", icon: ShieldCheck, section: "Tài khoản & Quản trị", check: (u) => !isGuestAccount(u) && (u.role === "ADMIN" || u.role === "DIRECTOR") },
];

export function AppShell({
  user,
  aiConfigured,
  backendMode,
  children,
}: {
  user: SafeUser;
  aiConfigured: boolean;
  backendMode: "supabase" | "local";
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [online, setOnline] = useState(true);
  const [offlineCount, setOfflineCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [alerts, setAlerts] = useState<SmartAlert[]>([]);
  const [alertDrawer, setAlertDrawer] = useState(false);
  const [liveClock, setLiveClock] = useState("");

  useEffect(() => {
    setLiveClock(formatLiveClockVi(new Date()));
    const clockTimer = setInterval(() => {
      setLiveClock(formatLiveClockVi(new Date()));
    }, 1000);
    return () => clearInterval(clockTimer);
  }, []);

  const visibleNav = NAV_ITEMS.filter((i) => i.check(user));
  const sections = Array.from(new Set(visibleNav.map((i) => i.section)));

  // Strict per-person route guard: everyone can ONLY access their own assigned workspace (+ /profile)
  useEffect(() => {
    if (isGuestAccount(user)) {
      if (!canGuestAccessPath(user, pathname)) {
        router.replace(guestHomePath(user));
      }
      return;
    }
    if (pathname === "/overview" || pathname === "/profile" || pathname === "/vendors" || pathname.startsWith("/vendors/")) return;
    if (user.role === "CLAIMS_MANAGER" && !["/claims", "/records", "/prop65-rsl", "/tan-cut"].some((p) => pathname.startsWith(p))) {
      router.replace("/claims");
    } else if (user.role === "LAB_MANAGER" || user.role === "QA_LAB") {
      if (user.taskScope === "LAB_TAN_CUT") {
        if (!pathname.startsWith("/prop65-rsl")) router.replace("/prop65-rsl");
      } else {
        const canProp65Rsl = user.role === "LAB_MANAGER" || user.taskScope === "LAB_LONG_PROP65";
        const allowedLab =
          pathname.startsWith("/lab") ||
          (canProp65Rsl && (pathname.startsWith("/prop65-rsl") || pathname.startsWith("/tan-cut")));
        if (!allowedLab) router.replace("/lab");
      }
    } else if (user.role === "QA") {
      const qaForbidden = ["/dashboard", "/rft-realtime", "/six-sigma", "/admin", "/claims", "/lab", "/cap", "/ai-copilot", "/reports", "/cfa-analytics"];
      const nonThoaForbidden = user.taskScope !== "QA_THOA_SAMPLE" ? ["/recycling", "/critical-points", "/cfa-audit"] : [];
      if ([...qaForbidden, ...nonThoaForbidden].some((p) => pathname.startsWith(p))) {
        router.replace("/qc-check");
      }
    }
  }, [user, pathname, router]);

  const refreshAlerts = useCallback(async () => {
    try {
      const res = await fetch("/api/alerts");
      if (res.ok) {
        const data = await res.json();
        setAlerts(data.alerts || []);
      }
    } catch {
      // ignore offline
    }
  }, []);

  const refreshOfflineCount = useCallback(async () => {
    const items = await listOfflineQueue();
    setOfflineCount(items.length);
  }, []);

  const runOfflineSync = useCallback(async () => {
    if (!navigator.onLine) return;
    const items = await listOfflineQueue();
    if (items.length === 0) return;
    setSyncing(true);
    try {
      const res = await fetch("/api/sync/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      if (res.ok) {
        const data = (await res.json()) as { results: Array<{ clientUuid: string; ok: boolean }> };
        for (const r of data.results || []) {
          if (r.ok) await removeOfflineItem(r.clientUuid);
        }
        await refreshOfflineCount();
        await refreshAlerts();
      }
    } finally {
      setSyncing(false);
    }
  }, [refreshOfflineCount, refreshAlerts]);

  useEffect(() => {
    setOnline(navigator.onLine);
    refreshOfflineCount();
    refreshAlerts();

    const handleOnline = () => {
      setOnline(true);
      runOfflineSync();
    };
    const handleOffline = () => setOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("tbs-offline-updated", refreshOfflineCount);
    const interval = setInterval(refreshAlerts, 30000);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("tbs-offline-updated", refreshOfflineCount);
      clearInterval(interval);
    };
  }, [refreshAlerts, refreshOfflineCount, runOfflineSync]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const resolveAlert = async (id: string) => {
    const res = await fetch("/api/alerts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) refreshAlerts();
  };

  const unresolvedAlerts = alerts.filter((a) => !a.isResolved);

  const mobileNavItems = isGuestAccount(user)
    ? visibleNav.slice(0, 4).map((i) => ({ href: i.href, label: i.label.split(" ")[0], icon: i.icon }))
    : user.role === "CLAIMS_MANAGER"
      ? [
          { href: "/claims", label: "Claims", icon: AlertTriangle },
          { href: "/records", label: "Đầu vào", icon: FolderKanban },
          { href: "/overview", label: "Giới thiệu", icon: Building2 },
          { href: "/profile", label: "Hồ sơ", icon: KeyRound },
        ]
      : user.role === "LAB_MANAGER" || user.role === "QA_LAB"
      ? [
          { href: "/lab", label: "LAB", icon: FlaskConical },
          { href: "/overview", label: "Giới thiệu", icon: Building2 },
          { href: "/profile", label: "Hồ sơ", icon: KeyRound },
        ]
      : user.role === "QA"
      ? [
          { href: "/qc-check", label: "Báo cáo QA", icon: ClipboardCheck },
          ...(user.canCfa ? [{ href: "/cfa-audit", label: "CFA AQL", icon: CheckCircle2 }] : [{ href: "/critical-points", label: "Trọng điểm", icon: Target }]),
          { href: "/records", label: "Phiếu", icon: FolderKanban },
          { href: "/profile", label: "Hồ sơ", icon: KeyRound },
        ]
      : [
          { href: "/dashboard", label: "Tổng quan", icon: LayoutDashboard },
          { href: "/qc-check", label: "QA", icon: ClipboardCheck },
          { href: "/lab", label: "LAB", icon: FlaskConical },
          { href: "/six-sigma", label: "6 Sigma", icon: Gauge },
        ];

  const homeHref = isGuestAccount(user) ? guestHomePath(user) : "/overview";

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-[#e2e8f0] bg-white text-[#0f172a]">
      <div className="flex h-16 items-center justify-between border-b border-[#e2e8f0] px-4">
        <Link href={homeHref} className="flex min-w-0 items-center gap-2.5">
          <img src="/images/tbs-logo.png" alt="TBS Group" className="h-8 w-auto shrink-0 object-contain" />
          <div className="min-w-0 border-l border-slate-200 pl-2.5 leading-tight">
            <div className="truncate text-xs font-extrabold text-[#0f172a]">QA · Giày Mẫu</div>
            <div className="truncate text-[10px] font-medium text-[#475569]">5A Đỗ Mười · Dĩ An</div>
          </div>
        </Link>
        <button className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 lg:hidden" onClick={() => setSidebarOpen(false)}>
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4">
        {sections.map((section) => (
          <div key={section} className="mb-5">
            <div className="mb-1.5 px-3 text-[10px] font-bold tracking-wider text-[#64748b] uppercase">
              {section}
            </div>
            <div className="space-y-0.5">
              {visibleNav
                .filter((i) => i.section === section)
                .map((item) => {
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  const Icon = item.icon;
                  let displayLabel = item.label;
                  if (item.href === "/lab" && user.taskScope && LAB_NAV_LABELS[user.taskScope]) {
                    displayLabel = LAB_NAV_LABELS[user.taskScope];
                  } else if (item.href === "/qc-check" && user.taskScope && QA_NAV_LABELS[user.taskScope]) {
                    displayLabel = QA_NAV_LABELS[user.taskScope];
                  } else if (item.href === "/records" && isGuestAccount(user)) {
                    displayLabel = canGuestView(user, "RECORDS_ALL")
                      ? "Kho phiếu kiểm (Chỉ xem)"
                      : canGuestView(user, "RECORDS_OAI")
                      ? "Phiếu vật tư (Anh Oai)"
                      : "Phiếu CFA (Chỉ xem)";
                  } else if (item.href === "/records" && user.role === "QA") {
                    displayLabel = "Phiếu của tôi";
                  } else if (item.href === "/records" && user.role === "CLAIMS_MANAGER") {
                    displayLabel = "Kiểm soát QA (Oai/Điệp/Hiền/Thoa)";
                  }
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-semibold transition ${
                        active
                          ? "bg-[#008744] text-white shadow-sm shadow-[#008744]/25"
                          : "text-[#475569] hover:bg-[#f1f5f9] hover:text-[#0f172a]"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{displayLabel}</span>
                    </Link>
                  );
                })}
            </div>
          </div>
        ))}
      </div>

      <div className="border-t border-[#e2e8f0] p-3">
        <div className="mb-2.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-[11px]">
          <div className="flex items-center justify-between text-[#475569]">
            <span>CSDL</span>
            <span className={backendMode === "supabase" ? "font-bold text-[#008744]" : "font-bold text-[#ea580c]"}>
              {backendMode === "supabase" ? "Supabase Live" : "Local Demo"}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[#475569]">
            <span>Gemini AI</span>
            <span className={aiConfigured ? "font-bold text-[#008744]" : "font-bold text-[#475569]"}>
              {aiConfigured ? "Đã kết nối" : "Engine nội bộ"}
            </span>
          </div>
        </div>

        <Link
          href="/profile"
          onClick={() => setSidebarOpen(false)}
          className="flex items-center justify-between gap-2 rounded-xl border border-[#e2e8f0] bg-white px-2.5 py-2 shadow-xs transition hover:border-[#008744]/40 hover:bg-[#ecfdf5]/30"
          title="Xem hồ sơ & Đổi mật khẩu"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                className="h-10 w-10 shrink-0 rounded-full border-2 border-[#008744]/35 bg-white object-cover object-top"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#ecfdf5] text-xs font-extrabold text-[#008744] ring-1 ring-[#008744]/20">
                {user.fullName.split(" ").slice(-1)[0]?.[0] || "U"}
              </div>
            )}
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-[#0f172a]">{user.fullName}</div>
              <div className="truncate text-[10px] font-medium text-[#475569]">{ROLE_LABELS[user.role]}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleLogout();
            }}
            title="Đăng xuất"
            className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </Link>

        <div className="mt-2 flex items-center justify-center gap-1.5 text-[10px] text-[#64748b]">
          <img src="/images/admin-profile.jpg" alt="Ngô Kim Thành" className="h-4 w-4 rounded-full bg-white object-cover object-center" />
          <span className="truncate">Admin: Ngô Kim Thành · AI QMS</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f8fafc]">
      <IdleSessionGuard />
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 lg:block 2xl:w-72">{sidebarContent}</aside>

      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-50 w-72 max-w-[85vw]">{sidebarContent}</div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64 2xl:pl-72">
        <header className="no-print sticky top-0 z-20 flex min-h-16 items-center justify-between gap-3 border-b border-[#e2e8f0] bg-white/95 px-4 py-2 backdrop-blur lg:px-6 2xl:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="touch-target flex shrink-0 items-center justify-center rounded-xl border border-[#e2e8f0] text-[#0f172a] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <img src="/images/tbs-logo.png" alt="TBS Group" className="h-6 w-auto shrink-0 lg:hidden" />
            <div className="hidden min-w-0 sm:block">
              <div className="truncate text-[11px] font-medium text-[#64748b]">
                Trụ sở chính · 5A Đường Đỗ Mười, Phường Dĩ An, Thành phố Hồ Chí Minh
              </div>
              <div className="font-display truncate text-sm font-bold text-[#0f172a]">
                Hệ thống QA Kiểm soát Chất lượng — Trung tâm Giày Mẫu TBS Group
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {liveClock && (
              <span className="hidden items-center gap-1.5 rounded-full border border-[#e2e8f0] bg-[#f8fafc] px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap text-[#0f172a] tabular-nums md:inline-flex">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#008744]" />
                {liveClock}
              </span>
            )}

            {offlineCount > 0 && (
              <button
                onClick={runOfflineSync}
                disabled={syncing || !online}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#fef3c7] px-3 py-1.5 text-xs font-bold whitespace-nowrap text-[#92400e] ring-1 ring-[#f59e0b]/40"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
                {offlineCount} chờ sync
              </button>
            )}

            <span
              className={`hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap ring-1 sm:inline-flex ${
                online ? "bg-[#ecfdf5] text-[#065f46] ring-[#008744]/20" : "bg-[#fef2f2] text-[#991b1b] ring-rose-200"
              }`}
            >
              {online ? <Wifi className="h-3.5 w-3.5 shrink-0" /> : <WifiOff className="h-3.5 w-3.5 shrink-0" />}
              {online ? "Online" : "Offline"}
            </span>

            {(user.role === "ADMIN" || user.role === "DIRECTOR") && (
              <button
                onClick={() => setAlertDrawer(true)}
                className="relative inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-bold whitespace-nowrap text-[#0f172a] hover:bg-[#f8fafc]"
              >
                <AlertTriangle className={`h-4 w-4 shrink-0 ${unresolvedAlerts.length > 0 ? "text-[#ea580c]" : "text-slate-400"}`} />
                <span className="hidden lg:inline">Cảnh báo</span>
                {unresolvedAlerts.length > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#dc2626] px-1.5 text-[11px] font-bold text-white tabular-nums">
                    {unresolvedAlerts.length}
                  </span>
                )}
              </button>
            )}

            <span className="hidden items-center gap-1.5 rounded-full bg-[#ecfdf5] px-3 py-1.5 text-xs font-bold whitespace-nowrap text-[#065f46] xl:inline-flex">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#ea580c]" />
              {ROLE_LABELS[user.role]}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1860px] flex-1 p-4 pb-24 sm:p-5 lg:p-6 lg:pb-8 2xl:px-8 2xl:py-7">
          {children}
        </main>

        <nav className={`no-print fixed right-0 bottom-0 left-0 z-20 grid border-t border-[#e2e8f0] bg-white/95 backdrop-blur lg:hidden ${mobileNavItems.length === 3 ? "grid-cols-3" : mobileNavItems.length === 1 ? "grid-cols-1" : "grid-cols-4"}`}>
          {mobileNavItems.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-bold ${
                  active ? "text-[#008744]" : "text-[#64748b]"
                }`}
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {alertDrawer && (
        <div className="no-print fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e2e8f0] px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-[#0f172a]">Smart Alerts — Cảnh báo KPI & LAB</h3>
                <p className="text-xs text-[#475569]">Vượt KPI chuỗi, lỗi lặp 3 lần, LAB FAIL, CFA FAIL & sửa bất thường</p>
              </div>
              <button onClick={() => setAlertDrawer(false)} className="rounded-lg p-1.5 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {alerts.map((al) => (
                <div
                  key={al.id}
                  className={`rounded-xl border p-3.5 text-sm ${
                    al.isResolved
                      ? "border-slate-200 bg-slate-50 opacity-70"
                      : al.severity === "CRITICAL"
                      ? "border-rose-200 bg-[#fef2f2]"
                      : "border-amber-200 bg-[#fef3c7]/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${al.isResolved ? "bg-slate-200 text-slate-600" : al.severity === "CRITICAL" ? "bg-[#dc2626] text-white" : "bg-[#ea580c] text-white"}`}>
                      {al.alertType}
                    </span>
                    <span className="text-[11px] text-slate-500">{new Date(al.createdAt).toLocaleString("vi-VN")}</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#0f172a]">{al.message}</p>
                  {!al.isResolved && (
                    <button onClick={() => resolveAlert(al.id)} className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-[#065f46] ring-1 ring-[#008744]/25">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#008744]" /> Xác nhận xử lý
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
