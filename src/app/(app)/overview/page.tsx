"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Building2,
  CalendarDays,
  CheckCircle2,
  FlaskConical,
  Gauge,
  MapPin,
  PartyPopper,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Trophy,
  Users,
  XCircle,
} from "lucide-react";
import { canGuestView, isGuestAccount } from "@/lib/guest-access";
import type { SafeUser } from "@/types/qms";

interface EventPreset {
  id: string;
  label: string;
  dateYmd: string;
  badge: string;
  headline: string;
  subline: string;
  message: string;
}

const UPCOMING_EVENTS: EventPreset[] = [
  {
    id: "tet-2027",
    label: "Tết Nguyên Đán 2027",
    dateYmd: "2027-02-06",
    badge: "SỰ KIỆN NỔI BẬT · XUÂN 2027",
    headline: "Chúc Mừng Năm Mới 2027 — Xuân An Khang & Thịnh Vượng",
    subline: "Kính chúc Ban Lãnh đạo và toàn thể CBNV Trung tâm Giày Mẫu TBS Group một năm mới Sức khỏe · Thành công · Bứt phá chất lượng!",
    message: "Cùng nhau chinh phục chuẩn mực Zero NQC và vươn tầm chất lượng quốc tế 2027.",
  },
  {
    id: "new-year-2027",
    label: "Tết Dương lịch 2027",
    dateYmd: "2027-01-01",
    badge: "CHÀO ĐÓN NĂM MỚI",
    headline: "Happy New Year 2027 — Kiến Tạo Chuẩn Mực Chất Lượng Mới",
    subline: "Khởi đầu hành trình số hóa QA & LAB toàn diện tại Trụ sở chính TBS Group.",
    message: "Mỗi đôi giày mẫu chuẩn xác là lời cam kết uy tín với khách hàng toàn cầu.",
  },
  {
    id: "xmas-2026",
    label: "Giáng sinh 2026",
    dateYmd: "2026-12-25",
    badge: "MÙA LỄ HỘI 2026",
    headline: "Giáng Sinh An Lành & Ấm Áp — Merry Christmas 2026",
    subline: "Cảm ơn tập thể QA, LAB và các Tổ sản xuất đã nỗ lực bền bỉ trong suốt năm 2026.",
    message: "Chúc đại gia đình TBS Group mùa Giáng sinh trọn vẹn niềm vui và bình an.",
  },
];

const PROCESS_STEPS = [
  {
    step: "01",
    title: "Tiếp nhận & Kiểm Đầu vào",
    okFlow: "So màu Swatch & giày Develop → Kiểm vật tư/phụ liệu → Đạt chuẩn chuyển nhập kho & phát sản xuất.",
    ngFlow: "Chuyển khu không đạt → Lập biên bản báo Công nghệ, Điều hành, QA → Xuất trả Nhà cung cấp.",
    color: "from-[#008744] to-[#15803d]",
  },
  {
    step: "02",
    title: "Cắt · Lạng · Cán · In/Ép",
    okFlow: "Kiểm dao/rập/SOP → Chặt, lạng, cán bạt, in lụa, thêu, ép Nosew → QCS phối đôi tập kết bán thành phẩm.",
    ngFlow: "Loại bỏ chi tiết sai màu/lẹm/cháy → Báo tổ trưởng & QA lập tức khóa lỗi tại nguồn.",
    color: "from-[#0f766e] to-[#008744]",
  },
  {
    step: "03",
    title: "May Mũ Giày (3 Tổ)",
    okFlow: "QA kiểm soát theo 6 khung giờ ca chuẩn (M01–M29) → Xe đồng bộ chuyển qua công đoạn Đế/Gò.",
    ngFlow: "Bỏ vào khu hàng không đạt → Sửa chữa lại hoặc đưa vào thống kê Tái chế / Block Rate.",
    color: "from-[#15803d] to-[#f59e0b]",
  },
  {
    step: "04",
    title: "Đế · Bonding & LAB Test",
    okFlow: "Mài đế, xử lý 258H, quét keo, UV & ép đế → Phòng LAB Mẫu (3.1 Testing & 3.2 Testing) kiểm thử độ bám dính và hóa lý.",
    ngFlow: "Mẫu LAB FAIL hoặc tách keo → Cảnh báo Smart Alert tức thì, Retest đến khi PASS & mở hồ sơ CAP.",
    color: "from-[#d97706] to-[#ea580c]",
  },
  {
    step: "05",
    title: "Gò · Lắp ráp & Hoàn thiện",
    okFlow: "May Strobel → Gò mũi/gót/dán đế → Máy lạnh tháo phom → Vệ sinh, dò kim & đóng hộp chuẩn xuất.",
    ngFlow: "Giày méo/nhăn/hở keo/dơ → Tách riêng sửa lại, kiểm tra lại 100% trước khi qua phòng kiểm hàng.",
    color: "from-[#ea580c] to-[#c2410c]",
  },
  {
    step: "06",
    title: "Kiểm AQL · CFA & Xuất hàng",
    okFlow: "QA kiểm AQL (ISO 2859-1) → Khách hàng kiểm CFA → Đạt chuẩn kéo băng keo, nhập kho & xuất hàng.",
    ngFlow: "Lô FAIL → Trả về chuyền, phân tích 4M1E / 6 Sigma, lập CAP khắc phục triệt để phòng tái diễn.",
    color: "from-[#008744] to-[#0f172a]",
  },
];

const GOALS_2027 = [
  { label: "Tỉ lệ lỗi Đầu vào / Cắt / In-Ép / Đế", value: "≤ 1.5%", sub: "Nâng từ ≤ 2% (RFT ≥ 98.5%)", tone: "green" },
  { label: "Tỉ lệ lỗi May (3 tổ) & Gò (1 tổ)", value: "≤ 4.0%", sub: "Nâng từ ≤ 5% (RFT ≥ 96.0%)", tone: "green" },
  { label: "Tỉ lệ Tái chế (Block Rate)", value: "≤ 1.5%", sub: "Kiểm soát chặt nguồn chủ quan", tone: "orange" },
  { label: "Điểm hài lòng khách hàng (OV)", value: "≥ 4.7★", sub: "Năm 2026: 4.52★ (KPI ≥ 4.5★)", tone: "amber" },
  { label: "Chi phí thu hồi (NO NQC)", value: "0", sub: "Tuyệt đối không phát sinh Claim lớn", tone: "green" },
  { label: "Audit Chuỗi & Phòng LAB", value: "GREEN / A", sub: "DPR: A · HRP: B→A · LAB 3.1/3.2: GREEN", tone: "green" },
];

const ROADMAP_2027 = [
  { q: "Quý 1 / 2027", title: "Đồng bộ hóa Dữ liệu Cloud", desc: "Chuyển toàn bộ dữ liệu QA, CFA, LAB, CAP và ảnh Camera minh chứng lên Supabase Cloud & sao lưu tự động." },
  { q: "Quý 2 / 2027", title: "Số hóa 100% Giấy tờ Xưởng Mẫu", desc: "Thay thế phiếu giấy tại 3 tổ May, 1 tổ Gò, 1 tổ In-Ép và Kho vật tư bằng điện thoại/tablet quét QR & PWA Offline." },
  { q: "Quý 3 / 2027", title: "Ứng dụng 6 Sigma & AI Dự báo", desc: "Tự động cảnh báo sớm mã giày rủi ro cao dựa trên lịch sử lỗi 4M1E, Bonding LAB và kiểm soát biểu đồ p-Chart." },
  { q: "Quý 4 / 2027", title: "Chuẩn hóa Mô hình Toàn Tập đoàn", desc: "Hoàn thiện bộ khung QA/LAB Trung tâm Giày Mẫu để nhân rộng tham chiếu cho các chi nhánh nhà máy TBS Group." },
];

function daysUntil(ymd: string): number {
  const now = new Date();
  const target = new Date(`${ymd}T00:00:00+07:00`);
  const diff = Math.ceil((target.getTime() - now.getTime()) / 86400000);
  return Math.max(0, diff);
}

export default function OverviewPage() {
  const [me, setMe] = useState<SafeUser | null>(null);
  const [eventId, setEventId] = useState<string>("tet-2027");

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setMe(d.user)).catch(() => {});
  }, []);

  const activeEvent = useMemo(
    () => UPCOMING_EVENTS.find((e) => e.id === eventId) || UPCOMING_EVENTS[0],
    [eventId]
  );
  const countdown = daysUntil(activeEvent.dateYmd);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl font-bold text-[#0f172a]">
            <Building2 className="h-6 w-6 text-[#008744]" /> Giới thiệu · Quy trình &amp; Mục tiêu 2027
          </h1>
          <p className="text-sm text-[#475569]">
            Cổng thông tin chung dành cho toàn thể cán bộ nhân viên Trụ sở chính — Trung tâm Giày Mẫu TBS Group.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {UPCOMING_EVENTS.map((ev) => (
            <button
              key={ev.id}
              type="button"
              onClick={() => setEventId(ev.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                eventId === ev.id
                  ? "bg-[#008744] text-white shadow-xs"
                  : "bg-white text-[#475569] ring-1 ring-[#e2e8f0] hover:bg-[#ecfdf5]"
              }`}
            >
              {ev.label}
            </button>
          ))}
        </div>
      </div>

      {/* Festive Upcoming Holiday / Event Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[#008744]/20 shadow-lg">
        <img
          src="/images/event-tet-2027.jpg"
          alt="Banner chào mừng sự kiện Lễ Tết 2027 TBS Group"
          className="h-[260px] w-full object-cover object-center sm:h-[300px]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#064e3b]/80 via-[#064e3b]/35 to-transparent" />
        <div className="absolute inset-0 flex flex-col items-center justify-center px-6 py-8 text-center text-white">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#fde68a]/40 bg-[#064e3b]/70 px-3.5 py-1 text-[11px] font-bold tracking-wider text-[#fde68a] backdrop-blur-sm">
            <PartyPopper className="h-3.5 w-3.5" /> {activeEvent.badge}
          </span>
          <h2 className="font-greeting mt-3 max-w-3xl text-3xl font-bold text-[#fef3c7] drop-shadow-md sm:text-5xl">
            {activeEvent.headline}
          </h2>
          <p className="mt-2.5 max-w-2xl text-xs font-medium text-white/95 sm:text-sm">
            {activeEvent.subline}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-1.5 text-xs font-bold text-white backdrop-blur-md">
              <CalendarDays className="h-4 w-4 text-[#fde68a]" />
              {countdown > 0 ? `Còn ${countdown} ngày đến ${activeEvent.label}` : `Đang diễn ra: ${activeEvent.label}`}
            </span>
            <span className="hidden items-center gap-1.5 rounded-full bg-[#ea580c]/90 px-4 py-1.5 text-xs font-bold text-white sm:inline-flex">
              <Sparkles className="h-3.5 w-3.5" /> {activeEvent.message}
            </span>
          </div>
        </div>
      </section>

      {/* Company Identity Card */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="relative overflow-hidden rounded-3xl border border-[#e2e8f0] bg-white shadow-xs lg:col-span-6">
          <img
            src="/images/tbs-1.jpg?v=20261225"
            alt="Biển hiệu Trụ sở chính TBS Group — HEAD OFFICE"
            className="h-full min-h-[260px] w-full object-cover object-center"
          />
          <div className="absolute right-0 bottom-0 left-0 bg-gradient-to-t from-[#0f172a]/90 via-[#0f172a]/50 to-transparent p-5 text-white">
            <div className="inline-flex items-center gap-2 rounded-lg bg-white/95 px-2.5 py-1">
              <img src="/images/tbs-logo.png" alt="TBS Group" className="h-5 w-auto" />
              <span className="text-[10px] font-extrabold text-[#008744]">TRỤ SỞ CHÍNH</span>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-white/95">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#f59e0b]" />
              5A Đường Đỗ Mười, Phường Dĩ An, Thành phố Hồ Chí Minh
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs lg:col-span-6">
          <div>
            <span className="rounded-full bg-[#ecfdf5] px-3 py-1 text-[11px] font-bold text-[#065f46]">
              VỀ CHÚNG TÔI
            </span>
            <h2 className="font-display mt-3 text-xl font-bold text-[#0f172a] sm:text-2xl">
              Trung tâm Giày Mẫu — TBS Group
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">
              Là đơn vị đầu não trực thuộc Trụ sở chính TBS Group, Trung tâm Giày Mẫu đảm nhận nghiên cứu, phát triển mẫu mới (Proto / SMS / FIT / CFM), kiểm thử vật lý &amp; bám dính tại hệ thống <strong>Lab Mẫu 3.1 &amp; 3.2 Testing</strong> và thiết lập chuẩn mực chất lượng (QA / CFA / CAP / 6 Sigma) trước khi chuyển giao sản xuất đại trà cho các nhà máy chi nhánh (Lefaso, Kiên Giang 1/2, Long Xuyên, Mỹ Phong...). Nhập liệu Tracking được thực hiện <strong>trực tiếp ngay trên hệ thống web</strong>.
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="flex items-center gap-3 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-3">
                <img src="/images/deputy-director-white.jpg" alt="Bà Nguyễn Thị Tâm" className="h-12 w-12 rounded-full border border-[#008744]/30 bg-white object-cover object-top" />
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-[#0f172a]">Bà Nguyễn Thị Tâm</div>
                  <div className="truncate text-[10px] font-semibold text-[#008744]">PGĐ Quản lý Chất lượng WWW</div>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-3">
                <img src="/images/admin-profile.jpg" alt="Kĩ sư Ngô Kim Thành" className="h-12 w-12 rounded-full border border-[#ea580c]/30 bg-white object-cover object-center" />
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-[#0f172a]">Kĩ sư Ngô Kim Thành</div>
                  <div className="truncate text-[10px] font-semibold text-[#ea580c]">Admin · Kĩ sư AI QMS</div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-center">
            <div>
              <div className="text-lg font-extrabold text-[#008744]">3 May · 1 Gò</div>
              <div className="text-[10px] font-medium text-[#64748b]">Cấu trúc tinh gọn</div>
            </div>
            <div>
              <div className="text-lg font-extrabold text-[#ea580c]">LAB 3.1 &amp; 3.2</div>
              <div className="text-[10px] font-medium text-[#64748b]">Testing &amp; Đế kho 3.4</div>
            </div>
            <div>
              <div className="text-lg font-extrabold text-[#0f172a]">ISO AQL</div>
              <div className="text-[10px] font-medium text-[#64748b]">6 Sigma &amp; CAPA</div>
            </div>
          </div>
        </div>
      </section>

      {/* WWW Customer #1 Evaluation & New RSL Standard */}
      <section className="grid gap-5 lg:grid-cols-12">
        {/* Left: Customer Evaluation & #1 Pride */}
        <div className="rounded-3xl bg-gradient-to-br from-[#008744] via-[#f59e0b] to-[#ea580c] p-[1.5px] shadow-sm lg:col-span-6">
          <div className="flex h-full flex-col justify-between rounded-[22px] bg-gradient-to-br from-[#ecfdf5] via-white to-[#fffbeb] p-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fef3c7] px-3 py-1 text-[11px] font-extrabold text-[#92400e] ring-1 ring-[#f59e0b]/30">
                  <Trophy className="h-3.5 w-3.5 text-[#d97706]" /> TỰ HÀO SỐ 1 NHỮNG NĂM GẦN ĐÂY
                </span>
                <img
                  src="/images/www-logo.png"
                  alt="Logo Chuỗi WWW"
                  className="h-8 w-auto object-contain"
                />
              </div>

              <h2 className="font-display mt-3 text-xl font-bold text-[#0f172a]">
                Đánh giá Khách hàng WWW — Dẫn đầu Chất lượng
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                Trung tâm Giày Mẫu TBS Group tự hào duy trì vị thế <strong>số 1 về đánh giá chất lượng &amp; độ tin cậy</strong> từ khách hàng <strong>WWW</strong> (Merrell · CAT · Saucony) trong những năm gần đây — nền tảng vững chắc cho toàn bộ nhà máy chi nhánh.
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl border border-[#f59e0b]/25 bg-white p-4 shadow-2xs">
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-black tracking-tight text-[#008744]">TOP #1</span>
                </div>
                <span className="hidden h-9 w-px bg-slate-200 sm:block" aria-hidden="true" />
                <div>
                  <div className="flex items-center gap-1">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <Star key={i} className="h-4 w-4 fill-[#f59e0b] text-[#f59e0b]" />
                    ))}
                    <span className="ml-1.5 text-base font-extrabold text-[#0f172a] tabular-nums">4.52★+</span>
                  </div>
                  <div className="text-[11px] font-medium text-[#64748b]">
                    Điểm hài lòng khách hàng OV (KPI ≥ 4.5★ · Mục tiêu 2027: ≥ 4.7★)
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl border border-[#008744]/20 bg-white p-2.5">
                <div className="text-sm font-extrabold text-[#008744]">GREEN</div>
                <div className="text-[10px] font-medium text-[#64748b]">Audit LAB 3.1 / 3.2</div>
              </div>
              <div className="rounded-xl border border-[#008744]/20 bg-white p-2.5">
                <div className="text-sm font-extrabold text-[#008744]">Hạng A</div>
                <div className="text-[10px] font-medium text-[#64748b]">Đánh giá DPR</div>
              </div>
              <div className="rounded-xl border border-[#ea580c]/20 bg-white p-2.5">
                <div className="text-sm font-extrabold text-[#ea580c]">3 Hãng</div>
                <div className="text-[10px] font-medium text-[#64748b]">Merrell · CAT · Saucony</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: New WWW RSL Standard Info */}
        <div className="flex flex-col justify-between rounded-3xl border border-teal-200/80 bg-gradient-to-br from-teal-50/70 via-white to-indigo-50/50 p-6 shadow-xs lg:col-span-6">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-100 px-3 py-1 text-[11px] font-extrabold text-teal-900">
              <FlaskConical className="h-3.5 w-3.5 text-teal-700" /> CẬP NHẬT WWW RSL MỚI
            </span>
            <h2 className="font-display mt-3 text-xl font-bold text-[#0f172a]">
              Tiêu chuẩn RSL Mới của WWW (Restricted Substances List)
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
              Tuân thủ nghiêm ngặt quy định danh mục hóa chất hạn chế phiên bản mới nhất của chuỗi <strong>WWW</strong> áp dụng đồng bộ cho vật tư đầu vào, mẫu phát triển và đơn hàng xuất khẩu.
            </p>

            <div className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-start gap-2.5 rounded-2xl border border-teal-100 bg-white p-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                <div>
                  <div className="font-bold text-[#0f172a]">Siết chặt hóa chất hạn chế (PFAS-free / C0 &amp; Prop 65)</div>
                  <p className="mt-0.5 text-[#475569]">
                    Kiểm soát chặt <strong>PFAS (ưu tiên C0 Non-Wicking)</strong>, kim loại nặng (<strong>Cd, Pb</strong>), Cr(VI), Formaldehyde, Phthalates và thuốc nhuộm Azo trên da, vải, keo và đế.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-2xl border border-indigo-100 bg-white p-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                <div>
                  <div className="font-bold text-[#0f172a]">Theo dõi RSL &amp; Prop 65 trực tuyến theo từng mã hàng</div>
                  <p className="mt-0.5 text-[#475569]">
                    Cập nhật báo cáo theo <strong>SKU / Stock</strong> &amp; <strong>Collection</strong> tại phân hệ <strong>Prop 65 · RSL</strong> trước khi phê duyệt giày CFM.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-100 bg-white p-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#008744]" />
                <div>
                  <div className="font-bold text-[#0f172a]">Cam kết tuân thủ từ Đầu vào vật tư đến Thành phẩm</div>
                  <p className="mt-0.5 text-[#475569]">
                    Phối hợp chặt giữa <strong>Nhà cung cấp · Sourcing · QA · Phòng LAB 3.1/3.2</strong> đảm bảo 100% đơn hàng đạt chuẩn an toàn hóa chất quốc tế.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quality & Defect Process Flow (from QUY TRÌNH TỔNG QUAN HTQLCL.xlsx) */}
      <section className="rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#0f172a]">
              <ShieldCheck className="h-5 w-5 text-[#008744]" /> Quy trình Kiểm soát Chất lượng &amp; Xử lý Lỗi (HTQLCL)
            </h2>
            <p className="text-xs text-[#475569]">
              Chuẩn hóa từ tài liệu chính thức <strong>QUY TRÌNH TỔNG QUAN HTQLCL</strong> — tách bạch rõ luồng Đạt (OK) và Không đạt (NG / Tái chế / CAP).
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full bg-[#f8fafc] px-3 py-1 text-[11px] font-bold text-[#475569] ring-1 ring-slate-200">
            <span className="inline-flex items-center gap-1 text-[#008744]"><CheckCircle2 className="h-3.5 w-3.5" /> OK</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1 text-[#dc2626]"><XCircle className="h-3.5 w-3.5" /> NG</span>
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {PROCESS_STEPS.map((st) => (
            <div key={st.step} className="flex flex-col rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 transition hover:border-[#008744]/40 hover:bg-white hover:shadow-sm">
              <div className="flex items-center gap-2.5">
                <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${st.color} text-xs font-extrabold text-white shadow-sm`}>
                  {st.step}
                </span>
                <h3 className="font-display text-sm font-bold text-[#0f172a]">{st.title}</h3>
              </div>
              <div className="mt-3 space-y-2 text-xs">
                <div className="flex items-start gap-2 rounded-xl bg-[#ecfdf5]/80 p-2.5 text-[#065f46]">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#008744]" />
                  <span>{st.okFlow}</span>
                </div>
                <div className="flex items-start gap-2 rounded-xl bg-[#fef2f2]/80 p-2.5 text-[#991b1b]">
                  <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#dc2626]" />
                  <span>{st.ngFlow}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2027 Strategic Goals & Roadmap */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs lg:col-span-6">
          <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#0f172a]">
            <Target className="h-5 w-5 text-[#ea580c]" /> Mục tiêu Chất lượng 2027
          </h2>
          <p className="mt-1 text-xs text-[#475569]">Định hướng nâng chuẩn toàn hệ thống vượt ngưỡng KPI 2026.</p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {GOALS_2027.map((g) => (
              <div key={g.label} className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
                <div className="text-[11px] font-semibold text-[#475569]">{g.label}</div>
                <div
                  className={`mt-1 text-2xl font-extrabold tabular-nums ${
                    g.tone === "orange" ? "text-[#ea580c]" : g.tone === "amber" ? "text-[#d97706]" : "text-[#008744]"
                  }`}
                >
                  {g.value}
                </div>
                <div className="mt-0.5 text-[10px] font-medium text-[#64748b]">{g.sub}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs lg:col-span-6">
          <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#0f172a]">
            <TrendingUp className="h-5 w-5 text-[#008744]" /> Lộ trình Chuyển đổi số QA/LAB 2027
          </h2>
          <p className="mt-1 text-xs text-[#475569]">Các cột mốc trọng tâm trong năm tài chính 2027.</p>

          <div className="mt-4 space-y-3">
            {ROADMAP_2027.map((item, idx) => (
              <div key={item.q} className="flex gap-3 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#008744] text-xs font-extrabold text-white">
                  Q{idx + 1}
                </span>
                <div>
                  <div className="text-[10px] font-bold tracking-wider text-[#ea580c] uppercase">{item.q}</div>
                  <div className="text-sm font-bold text-[#0f172a]">{item.title}</div>
                  <p className="mt-0.5 text-xs text-[#475569]">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quick Action Portal */}
      <section className="rounded-3xl bg-gradient-to-r from-[#008744] via-[#15803d] to-[#0f172a] p-6 text-white shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#fde68a]">
              <Award className="h-4 w-4" /> TRUY CẬP NHANH PHÂN HỆ
            </div>
            <h3 className="font-display mt-1 text-xl font-bold">
              Sẵn sàng bắt đầu ca làm việc hôm nay{me ? `, ${me.fullName}` : ""}?
            </h3>
          </div>

          <div className="flex flex-wrap gap-2">
            {((isGuestAccount(me) && canGuestView(me, "DASHBOARD")) || (!isGuestAccount(me) && (me?.role === "ADMIN" || me?.role === "DIRECTOR"))) && (
              <Link href="/dashboard" className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#065f46] shadow-sm hover:bg-[#ecfdf5]">
                <Gauge className="h-4 w-4" /> Dashboard Điều hành <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
            {!isGuestAccount(me) && (me?.role === "ADMIN" || me?.role === "DIRECTOR" || me?.role === "QA") && (
              <Link href="/qc-check" className="inline-flex items-center gap-1.5 rounded-xl bg-[#ea580c] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#c2410c]">
                <CheckCircle2 className="h-4 w-4" /> Nhập Tracking QA
              </Link>
            )}
            {isGuestAccount(me) && (canGuestView(me, "RECORDS_OAI") || canGuestView(me, "RECORDS_ALL") || canGuestView(me, "RECORDS_CFA")) && (
              <Link href="/records" className="inline-flex items-center gap-1.5 rounded-xl bg-[#ea580c] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#c2410c]">
                <CheckCircle2 className="h-4 w-4" /> {canGuestView(me, "RECORDS_ALL") ? "Xem Kho phiếu kiểm" : canGuestView(me, "RECORDS_OAI") ? "Xem Phiếu vật tư (Oai)" : "Xem Phiếu CFA"}
              </Link>
            )}
            {((isGuestAccount(me) && canGuestView(me, "CLAIMS")) || (!isGuestAccount(me) && (me?.role === "ADMIN" || me?.role === "DIRECTOR" || me?.role === "CLAIMS_MANAGER"))) && (
              <Link href="/claims" className="inline-flex items-center gap-1.5 rounded-xl bg-[#ea580c] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#c2410c]">
                <Target className="h-4 w-4" /> {isGuestAccount(me) ? "Xem Claims" : "Claims & Đầu vào"}
              </Link>
            )}
            {((isGuestAccount(me) && canGuestView(me, "LAB_FLOW")) || (!isGuestAccount(me) && (me?.role === "ADMIN" || me?.role === "DIRECTOR" || me?.role === "LAB_MANAGER" || me?.role === "QA_LAB"))) && (
              <Link href="/lab" className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2.5 text-xs font-bold text-white ring-1 ring-white/30 hover:bg-white/25">
                <FlaskConical className="h-4 w-4" /> {isGuestAccount(me) ? "Xem Phòng LAB" : "Nhập Tracking LAB"}
              </Link>
            )}
            {isGuestAccount(me) && canGuestView(me, "PROP65_RSL") && (
              <Link href="/prop65-rsl" className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2.5 text-xs font-bold text-white ring-1 ring-white/30 hover:bg-white/25">
                <ShieldCheck className="h-4 w-4" /> Xem Prop 65 · RSL
              </Link>
            )}
            <Link href="/profile" className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2.5 text-xs font-bold text-white ring-1 ring-white/30 hover:bg-white/25">
              <Users className="h-4 w-4" /> Hồ sơ &amp; Đổi mật khẩu
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
