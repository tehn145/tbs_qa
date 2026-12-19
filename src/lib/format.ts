import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("vi-VN").format(Math.round(value));
}

export function formatPct(value: number, digits = 1): string {
  return `${Number.isFinite(value) ? value.toFixed(digits) : "0.0"}%`;
}

export function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatVnd(value: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function formatDateTimeVi(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatDateVi(ymd: string): string {
  if (!ymd) return "—";
  const [y, m, d] = ymd.split("-");
  if (!y || !m || !d) return ymd;
  return `${d}/${m}/${y}`;
}

export function todayYmd(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60000);
  return local.toISOString().slice(0, 10);
}

export function currentWorkHourSlot(): string {
  const h = new Date().getHours();
  if (h < 8) return "06:30-07:30";
  if (h < 10) return "08:30-09:30";
  if (h < 12) return "10:30-11:30";
  if (h < 14) return "12:30-13:30";
  if (h < 16) return "14:30-15:30";
  return "16:30-17:30 (Tăng ca)";
}

export function getRftStatus(
  rftPct: number,
  target = 95,
  warning = 90
): { label: string; level: "good" | "warn" | "bad"; badgeClass: string } {
  if (rftPct >= target) {
    return { label: "Đạt chuẩn", level: "good", badgeClass: "bg-emerald-50 text-emerald-700 ring-emerald-200" };
  }
  if (rftPct >= warning) {
    return { label: "Cần chú ý", level: "warn", badgeClass: "bg-amber-50 text-amber-700 ring-amber-200" };
  }
  return { label: "Báo động", level: "bad", badgeClass: "bg-rose-50 text-rose-700 ring-rose-200" };
}
