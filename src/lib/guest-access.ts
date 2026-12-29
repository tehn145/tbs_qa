import { GUEST_VIEW_OPTIONS, type GuestViewKey, type SafeUser, type UserRole } from "@/types/qms";

export interface GuestCheckTarget {
  role: UserRole;
  isGuest?: boolean;
  guestAllowedViews?: GuestViewKey[];
}

export function isGuestAccount(user: Pick<GuestCheckTarget, "role" | "isGuest"> | null | undefined): boolean {
  if (!user) return false;
  return Boolean(user.isGuest || user.role === "SOURCING_VIEWER");
}

export function getEffectiveGuestViews(user: GuestCheckTarget | null | undefined): GuestViewKey[] {
  if (!user) return [];
  if (Array.isArray(user.guestAllowedViews)) return user.guestAllowedViews;
  if (user.role === "SOURCING_VIEWER") return ["OVERVIEW", "RECORDS_OAI"];
  if (user.isGuest) return ["OVERVIEW"];
  return [];
}

export function canGuestView(user: GuestCheckTarget | null | undefined, key: GuestViewKey): boolean {
  return isGuestAccount(user) && getEffectiveGuestViews(user).includes(key);
}

export function canGuestAccessPath(user: SafeUser, pathname: string): boolean {
  if (pathname === "/profile") return true;
  const views = getEffectiveGuestViews(user);
  if (pathname === "/overview" || pathname.startsWith("/overview/")) {
    return views.includes("OVERVIEW");
  }
  if (pathname === "/records" || pathname.startsWith("/records/")) {
    return views.includes("RECORDS_OAI") || views.includes("RECORDS_ALL") || views.includes("RECORDS_CFA");
  }
  if (pathname === "/tan-cut" || pathname.startsWith("/tan-cut/")) {
    return views.includes("PROP65_RSL");
  }
  if (pathname === "/vendors" || pathname.startsWith("/vendors/")) {
    return views.includes("VENDOR_QUALITY") || views.includes("DASHBOARD") || views.includes("LAB_FLOW");
  }
  const matched = GUEST_VIEW_OPTIONS.find(
    (opt) => opt.href !== "/overview" && opt.href !== "/records" && (pathname === opt.href || pathname.startsWith(`${opt.href}/`))
  );
  if (matched) return views.includes(matched.key);
  return false;
}

export function guestHomePath(user: GuestCheckTarget | null | undefined): string {
  const views = getEffectiveGuestViews(user);
  for (const opt of GUEST_VIEW_OPTIONS) {
    if (views.includes(opt.key) && opt.key !== "OVERVIEW") return opt.href;
  }
  if (views.includes("OVERVIEW")) return "/overview";
  return "/profile";
}

export const GUEST_PRESETS: Array<{ label: string; views: GuestViewKey[] }> = [
  { label: "Sourcing (chỉ Anh Oai)", views: ["OVERVIEW", "RECORDS_OAI"] },
  { label: "Khách Brand (Tổng quan · LAB · Prop 65)", views: ["OVERVIEW", "DASHBOARD", "LAB_FLOW", "PROP65_RSL", "RECORDS_ALL"] },
  { label: "Xem hết (trừ Claims)", views: GUEST_VIEW_OPTIONS.filter((o) => o.key !== "CLAIMS").map((o) => o.key) },
  { label: "Xem toàn bộ (Read-only)", views: GUEST_VIEW_OPTIONS.map((o) => o.key) },
  { label: "Chỉ trang Giới thiệu", views: ["OVERVIEW"] },
];
