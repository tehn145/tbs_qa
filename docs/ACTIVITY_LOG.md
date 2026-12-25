# NHẬT KÝ HOẠT ĐỘNG & CHỐT TIẾN ĐỘ (ACTIVITY LOG)

> Ghi nhận minh bạch từng mốc thời gian: yêu cầu đã chốt, file/tính năng đã hoàn thành, trạng thái kiểm thử (`PASS` / `FAIL` / `N/A`), và công việc tiếp theo.

---

## `[2026-12-19]` — Giai đoạn 0: Khởi tạo 4 Tài liệu Quản trị & Đề xuất Tech Stack

### 1. Đã chốt yêu cầu
- Xây dựng **Hệ thống QMS — TBS Group (Trung tâm Giày Mẫu, 5A Xuyên Á, Phường Dĩ An, TP.HCM)**.
- Áp dụng đầy đủ 3 vai trò RBAC (`QC`, `FACTORY_MANAGER`, `DIRECTOR`) + Audit Trail bắt buộc (`created_by`, `created_at`, `updated_by`, `updated_at`, `edit_history`).
- Cấu trúc Phân xưởng / Tổ / Công đoạn **động & tinh gọn** theo đặc thù Trung tâm Giày Mẫu (Khu Cắt, Khu May/Mũ, Khu Ép/Đế, Khu Gò/Lắp ráp, Khu Hoàn thiện).
- Đầy đủ 4 phần nghiệp vụ: Dashboard + RFT Realtime + Gemini 4M1E + Export Excel/PDF; QC Kiểm tra + Camera watermark; CFA Kiểm hàng chuẩn AQL; Trọng điểm mã giày nhắc tự động; Claim USD/VND; Kho phiếu; Báo cáo & AI Copilot; PWA Offline + QR/Barcode + Smart Alerts.

### 2. Kết quả phân tích nguồn tham khảo
- Kiểm tra URL `https://thaibinhshoesmyphong-ctrl.github.io/QLCL/4` → **HTTP 404**.
- Kiểm tra trang gốc `https://thaibinhshoesmyphong-ctrl.github.io/QLCL/` → **HTTP 200** nhưng chỉ chứa `<iframe>` Google Apps Script hiển thị màn hình tối/trống.
- Đã ghi nhận trung thực vào `EXP_LOG.md` và chuẩn hóa theo tiêu chuẩn Enterprise ngành giày + Master Data động.

### 3. Đã hoàn thành
- [x] [PROJECT_OVERVIEW.md](file:///d:/tbs_qc/docs/PROJECT_OVERVIEW.md) — Hiến pháp dự án, cấu trúc xưởng mẫu, ma trận RBAC, quy ước code & bảo mật.
- [x] [ARCHITECTURE.md](file:///d:/tbs_qc/docs/ARCHITECTURE.md) — Đề xuất Tech Stack, sơ đồ kiến trúc, ERD & schema PostgreSQL, bảng AQL ISO 2859-1 đã đối chiếu đường chéo, API endpoints, luồng Camera watermark & Gemini AI.
- [x] [EXP_LOG.md](file:///d:/tbs_qc/docs/EXP_LOG.md) — Thiết lập nhật ký lỗi sai và ghi nhận 2 bài học đầu tiên (URL tham khảo + kiểm chứng chéo AQL).
- [x] [ACTIVITY_LOG.md](file:///d:/tbs_qc/docs/ACTIVITY_LOG.md) — Khởi tạo nhật ký tiến độ.

### 4. Trạng thái kiểm thử
- Tài liệu quản trị `/docs/`: **PASS** (đầy đủ 4 file theo yêu cầu, chưa viết source code tính năng).
- Mã nguồn ứng dụng: **N/A** (đang chờ xác nhận Tech Stack).

## `[2026-12-19]` — Giai đoạn 1 → 4: Hoàn thiện Full-Stack MVP & Kiểm thử Live UI

### 1. Đã hoàn thành toàn bộ Source Code (Next.js 15 + TypeScript Strict + ECharts + Tailwind v4 + Prisma/Supabase)
- **Quản trị & Hạ tầng:**
  - `prisma/schema.prisma`, `prisma/seed.ts`, `supabase/migrations/001_init_qms.sql`, `.env.example`, `docs/DEPLOY_VERCEL_SUPABASE.md`.
  - PWA shell (`public/manifest.json`, `public/sw.js`, `public/icon.svg`, `src/components/PwaRegister.tsx`).
  - Core libs: `src/lib/aql-calculator.ts` (+ unit test), `src/lib/watermark.ts`, `src/lib/offline-db.ts`, `src/lib/auth.ts`, `src/lib/server/store.ts`, `src/lib/server/seed-data.ts`, `src/lib/server/analytics.ts`, `src/lib/server/ai-service.ts`.
- **Phần I — Tổng quan & Giám sát:**
  - Welcome (`/`), Login (`/login`), AppShell RBAC + Smart Alerts Drawer + Offline Sync Badge.
  - Dashboard Điều hành (`/dashboard`): Bộ lọc thông minh, 5 KPI + MoM, 6 biểu đồ ECharts (Xu hướng, Pareto 80/20, Phân xưởng, Công đoạn, Khung giờ, Heatmap Công đoạn × Khung giờ), AI Phân tích 4M1E, Xuất Excel (`.xlsx`) & In PDF A4.
  - RFT Phân xưởng Realtime (`/rft-realtime`): Auto-sync 15s, tổng hợp 11 tổ thuộc 5 khu Trung tâm Giày Mẫu, cảnh báo màu Đạt chuẩn / Cần chú ý / Báo động.
- **Phần II — Kiểm tra lỗi & Checklist ngành giày:**
  - QC Kiểm tra (`/qc-check`): Chạm nhanh di động/tablet, Camera trực tiếp đóng dấu watermark & nén JPEG, Quét QR/Barcode, nhắc tự động Trọng điểm mã giày, lưu Offline IndexedDB.
  - CFA Kiểm hàng (`/cfa-audit`): Chuẩn ISO 2859-1 / ANSI Z1.4, đơn đặc biệt nhân đôi mẫu, tự kết luận PASS/FAIL, bắt buộc chụp ảnh nếu có lỗi nặng/nghiêm trọng hoặc FAIL.
  - Trọng điểm mã giày (`/critical-points`), Claim chất lượng (`/claims` — tỷ giá USD/VND động & CAPA), Kho phiếu QC/CFA (`/records` — Audit Trail & cảnh báo sửa phiếu bất thường).
- **Phần III & IV — Phân tích chuyên sâu & Quản trị:**
  - Báo cáo tổng hợp Ngày/Tuần/Tháng (`/reports`), Phân tích kiểm hàng CFA (`/cfa-analytics`), AI Quality Copilot tiếng Việt (`/ai-copilot`), Quản lý tài khoản + Hiệu suất QC + Audit Log + Cấu hình xưởng động (`/admin`).

### 2. Trạng thái kiểm thử
- Unit test AQL (`npm test` — Vitest): **PASS** (`4/4` tests).
- Typecheck (`npm run typecheck` — `tsc --noEmit`): **PASS** (0 lỗi).
- Production Build (`npm run build` — Next.js 15.2.4): **PASS** (34/34 routes compiled).
- Live UI Verification trên `http://localhost:3000`: **PASS** (`8/8` luồng: Welcome, Login, Dashboard 6 biểu đồ + AI 4M1E, RFT Realtime, QC Check + nhắc trọng điểm, CFA AQL + nhân đôi mẫu, Claims USD/VND, Admin & Audit Log; 0 console error, 0 lỗi API 4xx/5xx).

## `[2026-12-19]` — Nâng cấp Responsive đa màn hình (kể cả 24-inch `1920×1080`)

### 1. Cải tiến đã thực hiện
- [globals.css](file:///d:/tbs_qc/src/app/globals.css): thêm `overflow-x: hidden` chống tràn ngang toàn trang.
- [AppShell.tsx](file:///d:/tbs_qc/src/components/AppShell.tsx): mở rộng khung nội dung lên `max-w-[1860px]` và sidebar `2xl:w-72` (`288px`) cho màn 24-inch, giữ gọn mobile drawer + thanh điều hướng đáy cho điện thoại.
- [EChartBox.tsx](file:///d:/tbs_qc/src/components/EChartBox.tsx): hỗ trợ responsive class height (`sm:` / `2xl:`) + lắng nghe cả `ResizeObserver` và `window.resize`.
- [dashboard/page.tsx](file:///d:/tbs_qc/src/app/(app)/dashboard/page.tsx): KPI grid `1 → 2 → 3 → 5` cột; biểu đồ tăng chiều cao hợp lý ở `2xl:`; thêm `containLabel: true` chống cắt nhãn trục Y tiếng Việt trên Heatmap và Top 10 công đoạn.
- Cập nhật grid widescreen cho `/qc-check`, `/cfa-audit`, `/critical-points`, `/cfa-analytics`, `/ai-copilot` (`100dvh`), `/admin` (`2xl:grid-cols-5` cho 5 khu xưởng mẫu), và trang Welcome (`2xl:max-w-[1560px]`).

### 2. Trạng thái kiểm thử Responsive (trước tinh chỉnh `containLabel: true`)
- `1920×1080` (màn hình 24-inch): **PASS** (`hScrollDeltaX = 0`, sidebar `288px`, main `1625.6px`, 5 KPI trên 1 hàng, 6 biểu đồ sắc nét, 5 thẻ xưởng `/admin` nằm gọn trên 1 hàng).
- `1366×768` (laptop chuẩn): **PASS** (`hScrollDeltaX = 0`, sidebar `256px`, main `1104px`, 5 KPI trên 1 hàng, 6 biểu đồ cân đối).
- `390×844` (điện thoại): **PASS** (`hScrollDeltaX = 0`, ẩn sidebar desktop, hiện hamburger `44×44px` + bottom nav, KPI & biểu đồ xếp 1 cột gọn gàng).
- Build lại sau khi thêm `containLabel: true` (`npm run build`): **PASS** (`34/34` routes compiled, 0 lỗi).

---

- [x] Soạn [EXECUTIVE_REPORT_QMS.md](file:///d:/tbs_qc/docs/EXECUTIVE_REPORT_QMS.md) — Báo cáo trình bày Ban Giám đốc, nhấn mạnh rõ vai trò **TBS Trụ sở chính — Trung tâm Giày Mẫu** (tách biệt với các chi nhánh xưởng đại trà Lefaso, Kiên Giang 1, Kiên Giang 2, Long Xuyên, Mỹ Phong,...).
- [x] Cập nhật nhấn mạnh sự khác biệt Trung tâm Giày Mẫu vs. Chi nhánh xưởng trong [PROJECT_OVERVIEW.md](file:///d:/tbs_qc/docs/PROJECT_OVERVIEW.md).

## `[2026-12-19]` — Đồng bộ Giao diện Stitch Design System + Logo & Chân dung thực tế

### 1. Assets đã tích hợp vào `public/images/`
- `tbs-logo.png` (từ `logo-tap-doan-tbs-group.png`): hiển thị tại Welcome pill, Login brand mark, Sidebar header, favicon & PWA manifest.
- `deputy-director.jpg` (cắt vuông sạch từ `hình sếp.jpg`, bỏ toàn bộ chữ poster xung quanh): hiển thị tại Welcome, Login quick selector, Sidebar profile & Executive greeting banner trên Dashboard.
- `welcome-profile.png` (từ `Professional ID Portrait of a Young Man.png`): hiển thị tại Welcome hero (`KĨ SƯ. NGÔ KIM THÀNH — KĨ SƯ TRÍ TUỆ NHÂN TẠO`), Login footer & Sidebar footer.
- `hq-campus.png` (từ `stitch_tbs_qms_gi_y_m_u/.../2._ng_nh_p_tbs_qms/images/image_1.png`): ảnh nền split-screen trang Login.

### 2. Nâng cấp Giao diện theo `tbs_qms_design_system.md`
- Bảng màu chuẩn **TBS Green (`#008744`) + Amber-Orange (`#EA580C` / `#F59E0B`) + Pure White (`#FFFFFF`) / Ice Gray (`#F8FAFC`)** + Font **`Rubik` (`latin`, `latin-ext`) + `Plus Jakarta Sans` (`vietnamese`) + `Fira Code`**.
- **Welcome (`/`):** Hiệu ứng nét vẽ tay Apple iPhone SVG `"Welcome"` + light sweep + 2 khung chân dung viền gradient + nút `"Giữ màn hình"` để trình chiếu với sếp.
- **Login (`/login`):** Split 7/5 HQ Campus backdrop + logo TBS + chọn nhanh tài khoản + footer tác giả.
- **AppShell & Dashboard (`/dashboard`):** Sidebar trắng với active pill `#008744`, greeting banner **Phó Giám đốc Quản lý Chất lượng**, biểu đồ màu thương hiệu TBS, card **AI Phân tích 4M1E** viền gradient xanh → cam.
- **QC Check (`/qc-check`), CFA Audit (`/cfa-audit`), Camera Modal:** CTA chính `#008744`, nút chụp Camera nổi bật `#ea580c`.
- **Tên vai trò Director trong seed:** cập nhật thành `Phó Giám đốc Quản lý Chất lượng` (mã `TBS-PGD`, giữ nguyên đăng nhập `giamdoc@tbsgroup.vn` / `Tbs@2026`).

### 3. Trạng thái kiểm thử
- `npm run typecheck`: **PASS** (0 lỗi).
- `npm run build`: **PASS** (34/34 routes compiled).
- Live UI Verification (`1440×900` tại `http://localhost:3000`): **PASS** toàn bộ 4 màn Welcome, Login, Dashboard, QC Check; mọi ảnh `/images/*` trả `HTTP 200 OK` và hiển thị rõ nét; **8/8 nhãn trục Y Heatmap** hiển thị trọn vẹn không bị cắt; 0 lỗi JS console, 0 lỗi API.

---

## `[2026-12-19]` — Pivot Toàn diện v2.0: QA Quản trị Chất lượng + LAB + CAP + Tái chế + 6 Sigma + 15 Tài khoản thật

### 1. Đọc & Tích hợp đầy đủ 5 file nghiệp vụ mới
- `danh sách tài khoản cấp phát.txt` — Cập nhật đủ **15 tài khoản thật** (`ADMIN`: Ngô Kim Thành; `DIRECTOR`: Nguyễn Thị Tâm — PGĐ QLCL WWW; `CLAIMS_MANAGER`: Trần Hoài Bảo — CHỈ quyền `/claims`; `QA`: Điệp, Hiền, Oai, Thoa [kiêm CFA]; `QA_LAB`: Vũ, Tân, Hải, Hằng, Long, Uyên, Hiệu, Hà).
- `CÁC LỖI VÀ MÃ LỖI MỚI NHẤT.xlsx` — Nhập chuẩn mã lỗi `V01–V17`, `C01–C13`, `I01–I18`, `M01–M21`, `G01–G22` và 6 khung giờ ca chuẩn (`06:30-07:30` đến `16:30-17:30 Tăng ca`).
- `CÓ ĐẦY ĐỦ MÃ LỖI VÀ KPI LỖI.xlsx` — Nhập mã lỗi Đế (`D01–D12`), phân cấp màu mức độ (`Đỏ=Critical`, `Vàng=Major`, `Xanh=Minor`), **KPI chuỗi** (`≤2%` Đầu vào/Cắt/In-Ép/Đế; `≤5%` May/Gò; `B/R ≤2%`; `OV ≥4.5★`; `NO NQC=0`; Audit Ratings HRP/DPR/Quality Grid/Env/LAB/Kho).
- `QUY TRÌNH TỔNG QUAN HTQLCL.xlsx` — Xác nhận luồng QA tổng quan (drawings XML 162 text nodes).
- `CÁC LỖI VÀ MÃ LỖI CHỈ THAM KHẢO.xlsx` — Tham khảo mẫu báo cáo Đầu vào, Bonding, Audit DPR, Kiểm hàng.

### 2. Nâng cấp Đã Thực hiện
- **Ảnh chân dung tách nền trắng:** Tạo mới `public/images/deputy-director-white.jpg` bằng AI image editor (giữ nguyên khuôn mặt, trang phục, nền trắng `#FFFFFF` sắc nét) cho Bà **Nguyễn Thị Tâm**, gắn avatar trực tiếp khi đăng nhập & trên Dashboard/Welcome/Admin.
- **6 Khâu tinh gọn Trung tâm Giày Mẫu:** Đầu vào, Cắt, In/Ép (1 tổ), May (**3 tổ**), Đế (Bonding), Gò (**1 tổ**, kiêm CFA).
- **3 Phân hệ mới:**
  - **Quản lý CAP (`/cap` + `/api/cap`)**
  - **Tổng hợp Tái chế / Block Rate (`/recycling` + `/api/recycling`)**
  - **Quản lý 4 Phòng LAB (`/lab` + `/api/lab`)**: Lab Mẫu 3.1 Testing, Lab Mẫu 3.2 Testing, Lab T2 Công nghệ, Lab T3–T4 Sản xuất
- **Phân tích 6 Sigma (`/six-sigma` + `src/lib/six-sigma.ts` + unit test):** DPMO, Sigma Level (σ), DPU, FTY, **p-Chart (UCL / CL / LCL ±3σ)** & DMAIC.
- **Dashboard v2.0 (`/dashboard`):** Tab **Tuần / Tháng / Năm**, so sánh 6 khâu vs KPI chuỗi, 4 phòng LAB, Tái chế, CAP, 6 Sigma, lũy kế chất lượng theo tháng & điểm Audit chuỗi.
- **RBAC chặt chẽ:** Admin (`admin@tbsgroup.vn`) xem Audit Log của TẤT CẢ mọi người kể cả PGĐ; `CLAIMS_MANAGER` (`bao.th@tbsgroup.vn`) CHỈ vào `/claims`; `QA` / `QA_LAB` chỉ gửi báo cáo thuộc phạm vi.
- **Camera Mobile HTTP LAN / HTTPS:** Bổ sung timeout `2.5s` tự kiểm tra `readyState`, sửa tràn ngang mobile `/qc-check` (`min-w-0`), giới hạn độ rộng modal `max-w-[min(100vw-24px,36rem)]`, và hướng dẫn Allow Camera + nút `Chọn / Chụp từ máy` (`capture="environment"`) màu cam nổi bật.

### 3. Trạng thái Kiểm thử v2.0
- `npm test` (AQL + Six Sigma): **PASS** (`6/6` tests).
- `npm run typecheck`: **PASS** (0 lỗi).
- `rbac_smoke.js` (RBAC backend + luồng QA Thoa → Dashboard PGĐ): **PASS** (`6/6` vai trò; `QA-20261219-0220` đẩy `dashTickets: 219 -> 220`).
- Live UI Verification (`1440×900` & `390×844`): **PASS** Welcome (ảnh nền trắng PGĐ Nguyễn Thị Tâm + Ngô Kim Thành + logo TBS), Admin (Dashboard Tuần/Tháng/Năm, 6 khâu vs KPI chuỗi, 4 phòng LAB, CAP, Tái chế, 6 Sigma, Audit Log ALL), PGĐ (ẩn Audit Log ALL), Mobile QA (`/qc-check` + `CameraCaptureModal`).
- Build cuối sau khi vá `min-w-0` & timeout camera (`npm run build`): **PASS** (`41/41` routes compiled, 0 lỗi).

## `[2026-12-19]` — Tinh chỉnh Welcome 10s, Chân dung Admin & Sửa lỗi Phông Tiếng Việt (`Be Vietnam Pro`)

### 1. Cải tiến đã thực hiện
- **Bắt buộc Welcome 10s -> Login -> Dashboard:**
  - Cập nhật [globals.css](file:///d:/tbs_qc/src/app/globals.css) & [page.tsx](file:///d:/tbs_qc/src/app/page.tsx) với nét chữ viết tay kiểu Apple iPhone (`iphoneHelloDraw`, `iphoneSweep10s`, `welcomeProgress10s`) chạy chậm 10 giây, lưu cờ `sessionStorage["tbs_welcome_seen"] = "1"` rồi tự chuyển sang `/login`; `/login` & layout authenticated chặn truy cập tắt nếu chưa qua Welcome/đăng nhập.
- **Tái căn khung ảnh chân dung Admin (`admin-profile.jpg`):**
  - Tạo ảnh vuông 1:1 nền trắng studio tự nhiên [admin-profile.jpg](file:///d:/tbs_qc/public/images/admin-profile.jpg) (thay thế ảnh crop dọc quá sát trước đó) và đồng bộ `object-cover object-center` trên toàn hệ thống.
- **Sửa lỗi phông tiêu đề tiếng Việt (`.font-display`):**
  - Nguyên nhân: Font `Rubik` chỉ hỗ trợ `latin` / `latin-ext`, thiếu glyph đầy đủ cho dấu tiếng Việt chồng (`Ệ`, `Ố`, `Ể`, `Ấ`, `ƯỢ`, `Ẫ`, `Ậ`...) khiến trình duyệt fallback lệch phông.
  - Khắc phục: Chuyển hoàn toàn sang **`Be Vietnam Pro`** (`subsets: ["latin", "vietnamese"]`, weights `500/600/700/800`) trong [layout.tsx](file:///d:/tbs_qc/src/app/layout.tsx) và [globals.css](file:///d:/tbs_qc/src/app/globals.css); xác nhận không còn tham chiếu `Rubik` trong `src/`.

### 2. Trạng thái kiểm thử
- `npm run typecheck`: **PASS** (0 lỗi).
- `npm run build`: **PASS** (`41/41` routes compiled, 0 lỗi).
- Live UI Verification trên `http://localhost:3000` (`/` và `/login`): **PASS** (`Be Vietnam Pro` `.woff2` HTTP `200`, tiêu đề tiếng Việt sắc nét đồng đều, `admin-profile.jpg` / `deputy-director-white.jpg` / `tbs-logo.png` HTTP `200`, 0 console error, 0 lỗi 404).
- **Nâng cấp bảo mật Vercel (`CVE-2025-66478`):** Nâng `next` từ `15.2.4` → **`15.5.31`** (cùng `package-lock.json`), xóa cache `.next` và kiểm tra lại:
  - `npm run typecheck`: **PASS** (0 lỗi).
  - `npm test`: **PASS** (`6/6` tests).
  - `npm run build`: **PASS** (`41/41` routes compiled, 0 lỗi).

## `[2026-12-21]` — Nâng cấp nhanh UX Welcome/Login/Dashboard, Mã lỗi đầy đủ, Hồ sơ Đổi mật khẩu & Trang Giới thiệu 2027

### 1. Các hạng mục đã hoàn thành
- **Welcome (`/`):** Bỏ thanh tiến độ và dòng đếm ngược `"Tự động chuyển sang Đăng nhập sau..."` (giữ hiệu ứng viết tay 10s + tự chuyển trang im lặng + nút `"Đăng nhập ngay"`); thống nhất địa chỉ tiếng Việt **`5A Đường Đỗ Mười, Phường Dĩ An, Thành phố Hồ Chí Minh`** toàn hệ thống.
- **Đăng nhập (`/login`):** Bỏ nhãn `"15 tài khoản cấp phát"`, dòng `"Điều hướng tự động theo đúng vai trò..."` và danh sách chọn nhanh tài khoản; thay bằng **Quality Pulse Animated Showcase** (sóng telemetry + marquee chỉ tiêu chất lượng); thay ảnh trụ sở cũ dính chữ `"ECOSTEP VIETNAM"` bằng [hq-campus-tbs.jpg](file:///d:/tbs_qc/public/images/hq-campus-tbs.jpg) mang biển hiệu **`TBS GROUP`**.
- **Header & Dashboard (`AppShell.tsx`, `dashboard/page.tsx`):**
  - Thêm đồng hồ **ngày giờ thực tế** (`formatLiveClockVi`) đặt ngay trước chip `Online` & nút `Cảnh báo`.
  - Lời chào tự động theo buổi (`sáng / trưa / chiều / tối`) bằng phông viết tay tiếng Việt **`Dancing Script`** (`subsets: ["latin", "vietnamese"]`).
  - Bỏ cụm `"6 khâu..."` trên Dashboard và `/qc-check`.
- **Mở rộng đầy đủ Mã lỗi & Lọc nhanh (`/qc-check`, `seed-data.ts`, `store.ts`):**
  - Bổ sung các mã lỗi còn thiếu từ Excel (`V18–V20`, `C14–C20`, `I19–I21`, `M22–M29`, `D13–D16`, `G23–G26`) kèm mô tả `"Lỗi khác"` cho từng khâu.
  - Tự động sync bổ sung mã lỗi mới trong `readStore()` (không làm mất phiếu cũ); tự reset bộ lọc khi đổi xưởng; hỗ trợ tab lọc chéo danh mục & ô tìm kiếm nhanh mã lỗi.
- **Hồ sơ & Đổi mật khẩu (`/profile`, `/api/auth/change-password`, `/api/admin/users/password`, `/admin`):**
  - Mọi tài khoản tự đổi mật khẩu tại `/profile` (có link trực tiếp từ avatar sidebar).
  - Mật khẩu đổi mới được mã hóa **AES-256-GCM** (`passwordEnc`, tách khỏi `SafeUser`), **CHỈ `ADMIN`** mới xem được qua nút **Xem** và **Reset** về mật khẩu gốc (`Tbs@2026`); mọi thao tác đều ghi vào `auditLogs`.
- **Trang Giới thiệu, Quy trình & Mục tiêu 2027 (`/overview`):**
  - Banner lễ hội chào mừng **Tết Nguyên Đán 2027 / Tết Dương lịch 2027 / Giáng sinh 2026** ([event-tet-2027.jpg](file:///d:/tbs_qc/public/images/event-tet-2027.jpg)) kèm đếm ngược ngày.
  - Hồ sơ Trụ sở chính TBS Group, sơ đồ 6 bước **Quy trình HTQLCL & Xử lý lỗi OK/NG** từ Excel, KPI Mục tiêu 2027 và Lộ trình Q1–Q4/2027.

### 2. Trạng thái kiểm thử
- `npm run typecheck`: **PASS** (0 lỗi).
- `npm test`: **PASS** (`6/6` tests).
- `npm run build` (`next@15.5.31`): **PASS** (`45/45` routes compiled).
- Smoke Test Backend (`132` mã lỗi auto-merge + đổi mật khẩu + `DIRECTOR` bị chặn `403` + `ADMIN` xem & reset về `Tbs@2026`): **PASS**.
- Live UI Verification (`/` → `/login` → `/dashboard` → `/overview` → `/admin` → `/profile`): **PASS** (0 console error, 0 lỗi 404).

## `[2026-12-21]` — Triển khai v2.1 theo `NHIỆM VỤ CÔNG VIỆC.txt` & 16 File Thực tế trong `TBS-QA/`

### 1. Hạng mục hoàn thành
- **Tích hợp 100% dữ liệu từ `TBS-QA/` (đã thêm `TBS-QA/` & `NHIỆM VỤ CÔNG VIỆC.txt` vào `.gitignore`):**
  - Cập nhật **15 MSNV thật** từ `danh sách nhân sự qlcl.xlsx` (`102611015` Ngô Kim Thành, `109307016` Nguyễn Thị Tâm, `102507015` Lê Trường Vũ, `102503035` Trần Hoài Bảo, `100705002` Vũ Thị Điệp, `311310043` Hà Thị Hiền, `102610002` Trần Thanh Oai, `109307017` Trần Thị Kim Thoa, cùng 7 nhân sự LAB).
  - Bổ sung **9 mã lỗi CFM chuẩn `E01–E09`** của chị Hà Thị Hiền (`MÃ LỖI KIỂM GIÀY CFM CỦA HIỀN.xlsx`).
  - Bổ sung **35 mã lỗi LAB chuẩn `WTM / ST / WH`** (`mã lỗi phòng lab.xlsx`).
- **Tự động đăng xuất sau 45 phút không hoạt động & Audit Log mở rộng:**
  - Component [IdleSessionGuard.tsx](file:///d:/tbs_qc/src/components/IdleSessionGuard.tsx) (đồng bộ đa tab qua `localStorage`, cảnh báo trước 1 phút, tự gọi `/api/auth/logout` với action `AUTO_LOGOUT`).
  - Cookie phiên `maxAge = 45 phút`; ghi log đầy đủ: `LOGIN`, `LOGOUT`, `AUTO_LOGOUT`, `UPLOAD_PHOTO`, `CREATE`, `UPDATE`, `REMIND`, `RETEST`, `CHANGE_PASSWORD`, `RESET_PASSWORD`, `REVEAL_PASSWORD`.
- **Phân quyền nghiêm ngặt "Ai chỉ làm việc của người đó" (`taskScope`):**
  - **Admin (`Ngô Kim Thành`):** Toàn quyền + Audit Log chi tiết.
  - **PGĐ (`Nguyễn Thị Tâm`):** Toàn quyền xem (`Read-only`).
  - **TP LAB (`Lê Trường Vũ` — `LAB_MANAGER`):** Toàn quyền xem & quản lý riêng 4 phòng LAB + KPI 7 nhân viên LAB.
  - **Trần Hoài Bảo (`CLAIMS_MANAGER`):** Claims + **Xem phiếu & Gửi nhắc nhở** riêng cho **anh Oai, chị Điệp, chị Hiền** (`/api/inspections/qc/[id]/remind`).
  - **4 QA (`Điệp`, `Hiền`, `Oai`, `Thoa`):** Workspace chuyên biệt trong `/qc-check` (`Chặt/In/Ép/Thêu + Gia công/NM/Nosew`, `CFM E01–E09`, `Da/PU/Mesh + So màu + Cấp độ + % da xài được`, `May/Gò/Đế/TP + CFA`), hỗ trợ **ĐVT (`Đôi/Chiếc/Chi tiết/Tấm/Mét`)**, thêm **`Lỗi khác` tự nhập**, chụp cả **Ảnh Đạt & Ảnh Lỗi**, tự khóa đúng xưởng & phiếu cá nhân.
  - **7 Nhân sự LAB (`Tân`, `Hải`, `Hằng`, `Long`, `Uyên`, `Hiệu`, `Hà`):** Màn nhập tối giản đúng việc từng người + **cơ chế Retest nhiều lần đến khi PASS** (`Long` Prop 65 Cd/Pb 3.2, `Uyên` 3.1 & Slip Test, `Hà` Compounds 3.1 & Đế nhập kho 3.4) + **tự động cộng KPI liên phòng cho anh Bùi Văn Hiệu**.
- **Biểu đồ Dashboard mới:** Thêm biểu đồ **Kết quả Kiểm tra Theo Nhân sự QA (Điệp · Hiền · Oai · Thoa) — Đạt vs Không đạt**.
- **Trung tâm tải 12 Mẫu Excel Tracking bắt buộc (`/api/export/tracking-template`):** Thiết kế theo đúng cột thực tế từ `TBS-QA/` cho từng nhân sự (`qa-diep`, `qa-hien`, `qa-oai`, `qa-thoa`, `lab-tan`, `lab-spec`, `lab-long`, `lab-uyen`, `lab-hieu`, `lab-ha`, `lab-all`, `claims`).

### 2. Trạng thái kiểm thử v2.1
- `npm run typecheck`: **PASS** (0 lỗi).
- `npm test`: **PASS** (`6/6` tests).
- `npm run build` (`next@15.5.31`): **PASS** (`46/46` routes compiled).
- Comprehensive RBAC & Workflow Smoke Test (`8/8` nhóm kiểm thử — MSNV thật, `141` mã lỗi gồm `E01–E09` CFM, TP LAB `vu.lt` cô lập đúng phòng LAB, Bảo chỉ xem Oai/Điệp/Hiền + nhắc nhở, 4 QA chặn chéo khu vực `403`, Hải/Hằng chặn chéo hãng `403`, Long Prop 65 `FAIL -> Retest PASS`, tải mẫu `.xlsx` `200`, PGĐ Read-only `403`): **PASS**.
- **Tách riêng giao diện & mã lỗi cá nhân triệt để (v2.2):**
  - **Sidebar cá nhân hóa** trong [AppShell.tsx](file:///d:/tbs_qc/src/components/AppShell.tsx) (ẩn toàn bộ mục thừa không thuộc phạm vi từng người).
  - **`/qc-check`:** Tách thành 4 form riêng biệt (`Điệp`: `C01–C20`, `I01–I21`; `Hiền`: **CHỈ `E01–E09`** CFM; `Oai`: **CHỈ `V01–V20`** + So màu / Cấp độ / `% da xài được`; `Thoa`: `M01–M29`, `D01–D16`, `G01–G26`). Admin/PGĐ có switcher xem thử từng người.
  - **`/lab`:** Tách giao diện riêng theo đúng file Excel từng nhân sự (`Tân`, `Hải`, `Hằng`, `Long`, `Uyên` 2 tab 3.1/Slip Test, `Hiệu` siêu tối giản 4 ô + tự cộng KPI, `Hà` 3 tab Compounds/Đế 3.4/In Ép). Chỉ TP LAB Vũ / PGĐ / Admin thấy tổng quan 4 phòng & KPI 7 nhân viên.
  - **`/claims`:** Nâng cấp đủ cột theo `TRACKING BẢO CLAIMS.xlsx` (`TBS No`, `Ship to Country`, `SAP No`, `SKU`, `Qty / Claim / B-C`, `Chuyền may/gò`, tab `Active` / `Dismissed`).
  - **Live UI Verification (`hien.ht` & `hieu.bv`):** **PASS** (0 console error, 0 lỗi 404; Hiền chỉ thấy đúng 4 menu & 9 mã lỗi `E01–E09`; Hiệu chỉ thấy 4 ô nhập SKU tối giản + tự cộng KPI).
- **Tinh chỉnh theo phản hồi thực tế (v2.3):**
  - Gỡ bỏ hoàn toàn **Lab T2 Công nghệ** (`LAB_T2_TECH`) và **Lab T3–T4 Sản xuất** (`LAB_T34_PROD`); chỉ giữ **Lab Mẫu 3.1 & 3.2 Testing** (kèm auto-migrate trong `readStore()` và tab Đế nhập kho 3.4 của Thu Hà).
  - Thay ảnh trụ sở bằng **ảnh thật công ty** (`hình công ty.jpg` → [tbs-company-real.jpg](file:///d:/tbs_qc/public/images/tbs-company-real.jpg)) trên cả `/login` và `/overview`.
  - Đặt **`/overview`** làm trang mặc định sau đăng nhập cho **tất cả tài khoản** (`defaultHomePath` & `homeHref`), kèm nút truy cập nhanh vào đúng không gian làm việc của từng vai trò.
  - Thống nhất nhập **Tracking trực tiếp ngay trên hệ thống web** (`Nhập Tracking QA` / `Nhập Tracking LAB`).

---

### 3. Việc tiếp theo cần làm
1. Lấy ý kiến Giám đốc chiều nay để bổ sung/chỉnh sửa danh mục mã lỗi, công đoạn hoặc biểu mẫu riêng của TBS (cập nhật trực tiếp trong `/admin` hoặc `src/lib/server/seed-data.ts`).
2. Kết nối **Supabase** (`DATABASE_URL`, `DIRECT_URL`, Storage `qms-evidence`), gắn `GEMINI_API_KEY` và nâng cấp `next` lên bản vá `CVE-2025-66478` trước khi deploy production trên **Vercel**.

## `[2026-12-21]` — Kiểm tra tổng thể cuối cùng & Chuẩn bị sẵn sàng gắn Supabase (`v2.3.1`)
- **Rà soát toàn bộ API Routes (26 routes) & UI pages:**
  - **Sửa lỗi phân quyền `Read-only` & `ai chỉ làm việc của người đó`:**
    - `src/app/api/cap/route.ts` + `src/app/(app)/cap/page.tsx`: Chặn `DIRECTOR` (Read-only), `LAB_MANAGER`, `QA_LAB`, `CLAIMS_MANAGER` khỏi ghi/sửa CAP; ẩn nút `+ Lập báo cáo CAP mới` và dropdown đổi trạng thái với tài khoản chỉ xem.
    - `src/app/api/recycling/route.ts` + `src/app/(app)/recycling/page.tsx`: Chặn `DIRECTOR`, `LAB_MANAGER`, `QA_LAB`, `CLAIMS_MANAGER` khỏi xem/ghi tái chế; chỉ `ADMIN` và `QA_THOA_SAMPLE` (Trần Thị Kim Thoa) được ghi nhận lỗi tái chế.
    - `src/app/api/claims/route.ts` + `src/app/(app)/claims/page.tsx`: Chặn `DIRECTOR` ghi/sửa Claim và đổi tỷ giá (`POST`/`PATCH` 403); sửa thẻ tổng hợp USD/VND tính riêng theo tab `Active` / `Dismissed` (miễn phạt) kèm số đếm từng tab và reset form sau khi lưu.
    - `src/app/api/critical-points/route.ts` + `src/app/(app)/critical-points/page.tsx`: Chặn `DIRECTOR`, `LAB_MANAGER`, `QA_LAB`, `CLAIMS_MANAGER` khỏi tạo/sửa điểm trọng yếu mã giày.
    - `src/app/api/inspections/qc/[id]/route.ts`: Bổ sung scoping cho `GET` (`QA` chỉ xem phiếu của mình; `CLAIMS_MANAGER` chỉ xem phiếu của Oai/Điệp/Hiền; chặn LAB) và siết chặt `PATCH`.
    - `src/app/api/inspections/cfa/route.ts`: Bổ sung kiểm tra `canAccessCfa` cho `GET`.
    - `src/app/api/export/excel/route.ts`: Giới hạn xuất file Excel tổng hợp cho `ADMIN` / `DIRECTOR`, đồng bộ màu TBS Green `#008744` & Amber `#EA580C`, bổ sung 2 sheet **LAB 3.1 & 3.2** và **CAP & Tái chế**.
  - **Sửa địa chỉ cũ còn sót (`5A Xuyên Á` → `5A Đường Đỗ Mười, Phường Dĩ An, TP.HCM`)** trong `src/app/(app)/reports/page.tsx` và `src/lib/server/ai-service.ts`.
- **Đồng bộ hoàn toàn Schema Supabase / Prisma v2.3:**
  - Cập nhật `prisma/schema.prisma` khớp 1:1 với `src/types/qms.ts` (6 roles, 15 `TaskScope`, `LAB_31`/`LAB_32`, bảng `CapItem`, `RecycleRecord`, `LabTestRecord`, toàn bộ trường Claim/QA/LAB mới).
  - Cập nhật `prisma/seed.ts` seed đầy đủ dữ liệu mẫu (15 users, 141 mã lỗi, QA, CFA, Claims, CAP, Recycle, LAB 3.1 & 3.2, `chain_kpis`).
  - Cập nhật `supabase/migrations/001_init_qms.sql` bật RLS cho toàn bộ 17 bảng và bucket `qms-evidence`.
- **Cập nhật tài liệu quản trị:** `docs/PROJECT_OVERVIEW.md`, `docs/ARCHITECTURE.md`, `docs/EXP_LOG.md`, `docs/ACTIVITY_LOG.md`.
- **Trạng thái kiểm thử:** **PASS toàn bộ** — `npx prisma validate` OK, `npm run typecheck` (0 lỗi), `npm test` (`6/6`), `npm run build` (`46/46` routes), RBAC & Excel live smoke test **`31/31 PASS`** (15 users, 141 mã lỗi `V:20, C:20, I:21, M:29, D:16, G:26, E:9`, chỉ còn `LAB_31`/`LAB_32`, 12/12 mẫu Tracking `.xlsx` tải OK).

## `[2026-12-22]` — Hoàn thiện Quy trình Liên kết LAB 4 Bước, Tối giản Form QA & Excel Tracking/Report Đẹp (`v2.4.0`)
- **Luồng liên kết thực tế Phòng LAB (`Hải/Hằng → Tân → Hiệu → Long/Uyên/Hà`):**
  - **Bước 1 — Hải (Merrell) & Hằng (CAT/Saucony):** Nhập Spec kinh doanh chọn **`Test Color`** (liệu nhắc lại khác màu) / **`Test Complete`** (liệu mới hoàn toàn) / **`Dùng lại`**; tự chuyển hàng đợi `WAITING_CUT` sang Tân.
  - **Bước 2 — Tân:** Nhìn thấy hàng đợi `WAITING_CUT` từ Hải & Hằng → bấm 1 click **`Đã cắt → Chuyển Hiệu test`** (`READY_FOR_TEST`).
  - **Bước 3 — Hiệu:** Nhìn thấy hàng đợi `READY_FOR_TEST` & `TESTING` → cập nhật **`Bắt đầu test`** / **`Đã test xong (Chờ nhập KQ)`** (`result = PENDING`, **chưa có PASS/FAIL**).
  - **Bước 4 — Long / Uyên / Hà:** Nhìn thấy hàng đợi `TESTED_PENDING_RESULT` → nhập **`PASS`/`FAIL`**, chọn **`Test lần đầu` / `Retest`**, **lần thứ mấy**, **mã lỗi** (35 mã WTM/ST/WH khi FAIL), **số thực tế**, và **Prop 65 (`Cd` / `Pb`)** cho Long.
  - **API:** Bổ sung `PATCH /api/lab` với phân quyền allow-list chặt chẽ theo từng bước (`MARK_CUT`, `START_TEST`, `FINISH_TEST_PENDING_RESULT`, `ENTER_RESULT`).
- **Tối giản Form QA (`/qc-check`) & chuẩn hóa thuật ngữ:**
  - Chuẩn hóa **Hiền = Giày CFM (Conform)**; **Điệp = Chi tiết từng mã giày**; **Oai = Vật tư đầu vào (Da/PU/Mesh)**; **Bảo = Claims & Giám sát/nhắc nhở QA**.
  - Rút gọn form: **Ngày kiểm**, **Khu** (dropdown), **Công đoạn** (**tự nhập + gợi ý `<datalist>`**), **Mã Stock**, **Pattern Name**, **3 khung giờ (`Sáng` / `Chiều` / `Tăng ca`)**, **Đơn vị tính**.
  - Tự migrate khung giờ cũ trong `store.ts` để biểu đồ Dashboard đồng bộ 3 khung ca.
- **Nâng cấp xuất Excel (`/api/export/tracking-template`):**
  - Thiết kế lại chuẩn đẹp (banner TBS Green `#008744`, freeze header, AutoFilter, zebra rows, **Data Validation dropdown**, Landscape A4, Sheet 2 **Hướng dẫn & Mã lỗi**).
  - Hỗ trợ cả **`?mode=template`** (Mẫu Tracking tham khảo) và **`?mode=report`** (**Báo cáo thực tế** dữ liệu thật có tô màu `PASS`/`FAIL`/`CHỜ KQ`) — thêm nút tải trực tiếp ở `/lab`, `/qc-check`, `/claims`.
- **Đồng bộ `prisma/schema.prisma` & `prisma/seed.ts` lên `v2.4.0`**.
- **Trạng thái kiểm thử:** **PASS toàn bộ (`v2.4.0`)** — `npx prisma validate` OK, `npm run typecheck` (0 lỗi), `npm test` (`6/6`), `npm run build` (`46/46` routes), **E2E Pipeline & RBAC Smoke Test `19/19 PASS`** (đủ 4 bước liên kết `Hải → Tân → Hiệu → Long (FAIL lần 1 + Retest lần 2 PASS)`, chặn `403` đúng người, form QA tối giản `Sáng/Chiều/Tăng ca` + `Giày CFM (Conform)`, tải đủ **12/12 Mẫu Tracking `.xlsx`** & **12/12 Báo cáo thực tế `.xlsx`**).

## `[2026-12-22]` — Khóa sửa phiếu 24h, Tải từng phiếu `.xlsx`, Kiểm toán không trùng quyền & KPI 15 nhân sự (`v2.4.1`)
- **Khóa chỉnh sửa sau 1 ngày (24 giờ):**
  - Server-side `src/app/api/inspections/qc/[id]/route.ts`: Chặn cứng `403` nếu `ageHours > 24` kể từ `createdAt` (áp dụng cả QA & Admin).
  - UI `src/app/(app)/records/page.tsx`: Hiển thị trạng thái `Sửa được (Xh)` hoặc `🔒 Khóa sửa (>1 ngày)` trực tiếp trên bảng và khóa form trong modal chi tiết.
- **Tải xuống từng phiếu kiểm `.xlsx`:**
  - Mới: `src/app/api/inspections/qc/[id]/export/route.ts` (banner TBS Green `#008744`, thông tin phiếu, KPI Đạt/Lỗi/RFT, danh sách lỗi, ảnh minh chứng, nhắc nhở & Audit Trail; RBAC giống `GET`).
  - Nút tải `.xlsx` có ngay trên từng dòng bảng và trong modal chi tiết tại `/records`.
- **KPI tự động cho toàn bộ 15 nhân sự (không trùng quyền):**
  - Mới: `src/lib/server/kpi.ts` + `src/app/api/admin/kpi-export/route.ts` (xuất Excel KPI 15 nhân sự cho `ADMIN` & `DIRECTOR`).
  - Hiển thị trực tiếp trên `/admin` (cột `Hôm nay` + `KPI Tự động`) và thanh KPI cá nhân trên `/records` (cho Bảo & 4 QA).
- **Tinh chỉnh UI:** Căn thẳng text trong `<select>` trên `/qc-check`.
- **Trạng thái kiểm thử:** **PASS toàn bộ** — `npm run typecheck` (0 lỗi), `npm test` (`6/6`), `npm run build` (`47/47` routes), **Audit 15 nhân sự · RBAC · Khóa 24h · Export `.xlsx` `19/19 PASS`**.

## `[2026-12-22]` — Cập nhật Mã lỗi CFM mới nhất, Khóa Dropdown, IN HOA & Chụp ảnh Chỉ khi Không đạt (`v2.4.2`)
- **Đồng bộ file `TBS-QA/MÃ LỖI KIỂM GIÀY CFM CỦA HIỀN.xlsx` (11:04 ngày 22/12/2026):**
  - Cập nhật **`E07`**: `"Khác màu địa lưỡi gà (LGA)"` → **`"Khác màu"`**.
  - Cập nhật **`E09`**: `"Khác màu đế nhãn"` → **`"Khác màu đế"`**.
  - `src/lib/server/store.ts` tự động đồng bộ tên mã lỗi mới vào dữ liệu cục bộ.
- **Khóa trường chọn & chuẩn hóa `/qc-check`:**
  - **Công đoạn:** chuyển từ ô tự nhập tự do sang **dropdown khóa chuẩn** + tùy chọn **`Khác (tự nhập)`** (chỉ hiện ô text khi chọn `Khác`).
  - **Loại vật tư:** mặc định dropdown **`Da` / `PU` / `Mesh` / `Khác (tự nhập)`**.
  - **Mã Stock & Pattern Name:** ép **IN HOA** mặc định cả client & server (`toUpperCase()`).
  - **Chụp ảnh minh chứng:** bỏ nút `Ảnh Đạt`, **chỉ giữ nút `Chụp ảnh lỗi`** kèm chú thích rõ (*Đạt: không cần chụp hình · Không đạt: chụp minh chứng*).
  - **Bỏ tên cá nhân** (`Điệp`, `Hiền`, `Oai`, `Thoa`) khỏi tiêu đề form, nút chuyển tab Admin và tiêu đề file Excel QA (`/api/export/tracking-template`).
- **Trạng thái kiểm thử:** PASS (`typecheck` 0 lỗi, `vitest` 6/6, `build` 47/47 routes, API verify E07/E09 + uppercase OK).

## `[2026-12-22]` — Rút gọn LAB thành 3 bước (Bỏ Tân cắt liệu) & Mẫu Tracking Thống Nhất + Upload Excel Tự Động (`v2.5.0`)
- **Rút gọn quy trình LAB thành 3 bước khép kín (`Hằng/Hải → Hiệu → Long/Uyên/Hà`):**
  - Bỏ bước cắt liệu của Tân khỏi luồng chính (`WAITING_CUT` tự động remap sang `READY_FOR_TEST` trong `store.ts`).
  - Hằng/Hải gửi `Test Color` hoặc `Test Complete` → vào thẳng hàng đợi `READY_FOR_TEST` của **Hiệu** (`src/app/api/lab/route.ts`, `src/app/(app)/lab/page.tsx`).
  - Tài khoản Tân vẫn tồn tại (khớp danh sách nhân sự 15 người) dưới vai trò hỗ trợ ngoài luồng chính.
- **Thống nhất 1 mẫu Tracking Excel & Upload tự động không cần nhập tay:**
  - Thêm 2 mẫu chuẩn thống nhất trong `src/app/api/export/tracking-template/route.ts`: **`qa-unified`** (toàn bộ phận QA) và **`lab-unified`** (toàn phòng LAB 3.1/3.2).
  - Thêm API **`src/app/api/import/tracking/route.ts`** (`POST` multipart `.xlsx`): tự nhận diện dòng tiêu đề cột (tương thích cả mẫu thống nhất lẫn file tracking cũ), tự chuyển **IN HOA**, tự tách mã lỗi, tuân thủ chặt RBAC (`DIRECTOR`/`LAB_MANAGER` Read-only `403`, Hải chỉ Merrell, Hằng chỉ CAT/Saucony, Hiệu luôn `PENDING`), ghi Audit Log.
  - Thêm component **`src/components/TrackingUploadButton.tsx`** gắn vào `/qc-check`, `/lab`, và `/claims`.
- **Trạng thái kiểm thử:** **PASS toàn bộ** — `typecheck` (0 lỗi), `vitest` (`6/6`), `build` (`48/48` routes), **E2E Round-Trip 10/10 PASS** (Hải gửi thẳng Hiệu `READY_FOR_TEST`, `waitingCut = 0`, upload tự động `qa-unified` `3/3` dòng, `lab-unified` `3/3` dòng, `claims` `1/1` dòng, chặn Director `403`).

## `[2026-12-22]` — Tinh chỉnh theo thực tế: Hằng/Hải (`Comment`, mẫu trắng), Hiệu 1-click `Bắt đầu test`, Long Prop 65 (`Stock/Collection/Status`) (`v2.5.1`)
- **Hằng & Hải (`type=lab-spec`):** Mẫu Excel trắng thừa kế đúng **11 cột gốc** từ `TRACKING HẰNG HẢI LÀM TEST 3.1 3.2.xlsx` (**0 dòng dữ liệu mẫu**). Khi upload ưu tiên lấy cột **`Comment`** đẩy thẳng sang hàng đợi của Hiệu.
- **Hiệu:** Gộp còn **1 nút duy nhất `Bắt đầu test`** (bỏ hẳn nút `Đã test xong`) → chuyển thẳng sang `TESTED_PENDING_RESULT` (`result: "PENDING"`) để Long/Uyên/Hà nhập kết quả.
- **Tân:** Tách riêng khỏi luồng chính, sẽ cấu hình luồng riêng sau.
- **Long (Prop 65):** Thêm mẫu trắng **`type=lab-prop65`** & API **`module="PROP65"`** chỉ lấy **3 cột: `SKU/ STOCKS`, `COLLECTION NAME`, `STATUS`**.
- **Sửa lỗi dò header Excel (`src/app/api/import/tracking/route.ts`):** Bỏ qua dòng gộp ô (merged banner/subtitle) & ưu tiên khớp chính xác tên cột (`Material` không nhầm `material type`).
- **Trạng thái kiểm thử:** **PASS toàn bộ** — `typecheck` (0 lỗi), `vitest` (`6/6`), `build` (`48/48` routes), **Round-Trip `12/12 PASS`**.

## `[2026-12-22]` — Upload Thẳng File Excel Tracking Gốc Đa Sheet + Tự Động Chống Trùng (`v2.5.2`)
- **Mục tiêu thực tế:** Nhân sự **không cần đổi mẫu hay nhập lại** — chỉ cần bỏ thẳng đúng file Excel tracking hiện có đang làm hằng ngày lên hệ thống.
- **Nâng cấp `src/app/api/import/tracking/route.ts`:**
  - **`detectBestSheets()`:** Tự động quét toàn bộ sheet, bỏ qua `PIVOT` / `huong dan` / `sheet2` / `sheet6`, ưu tiên sheet mới/đang dùng (`2026`, `2025-NEWID` thay `OLDID`, `Sheet3` cho file chị Hà, `2024-2026` cho Prop 65, và đọc song song `2026` + `2026 (Dismissed)` cho Claims).
  - **`findLastDataRow()`:** Dò chính xác dòng có dữ liệu cuối cùng, tránh rơi vào vùng dòng trống định dạng sẵn (`DE`: 982 dòng nhưng dữ liệu đến dòng 473; `3.1 `: 20,511 dòng nhưng dữ liệu đến ~17,594).
  - **Mở rộng nhận diện cột gốc:** `ten vt`, `ten vat tu`, `so lab`, `ma de`, `outsole compound`, `sole name`, `colors`, `vendor`/`ncc`/`ncu`, `nhan ngay`, `type loai de`, `bonding`, `charge back`, `www sap no`, `sku/ stocks`, `collection name`, `status`.
  - **Tự động lọc trùng (`dupCount`):** Upload lại file cũ chỉ nhập thêm dòng mới (bổ sung `color` vào khóa chống trùng của LAB để giữ đủ các dòng cùng Submission khác màu của Hằng/Hải).
- **Nâng cấp `src/components/TrackingUploadButton.tsx`:** Hiển thị tên **sheet đã tự động đọc**, số dòng **nhập mới**, số dòng **bỏ qua / trùng** và hướng dẫn ngắn gọn.
- **Trạng thái kiểm thử thực tế trên 11 file Excel gốc trong `TBS-QA/`:** **11/11 PASS** (tất cả lần upload thứ 2 trả **`importedCount: 0`**):
  - `TRACKING HẰNG HẢI LÀM TEST 3.1 3.2.xlsx` (`Hằng`): sheet `29.9` → **58 dòng mới** (đủ `Comment` → `READY_FOR_TEST`), lần 2: **0** (`58` trùng).
  - `TRACKING HẰNG HẢI LÀM TEST 3.1 3.2.xlsx` (`Hải`): sheet `29.9` → bỏ qua đúng 58 dòng CAT (Hải chỉ Merrell).
  - `TRACKING TES PROP 65 - LONG.xlsx` (`Long`, `PROP65`): sheet `2024-2026` (bỏ `PIVOT`) → **397 dòng mới** (`SKU/STOCKS`, `COLLECTION NAME`, `STATUS`), lần 2: **0** (`400` trùng).
  - `TRACKING 3.2 RESULTS - LONG.xlsx` (`Long`): sheet `Sheet1` → **398 dòng mới**, lần 2: **0** (`400` trùng).
  - `RE.TEST MỚI UYÊN.xlsx` (`Uyên`): sheet `2025-NEWID` (bỏ `OLDID`) → **350 dòng mới**, lần 2: **0** (`400` trùng).
  - `SLIP TEST 2024-2026 UYÊN.xlsx` (`Uyên`): sheet `Sheet1` → **81 dòng mới**, lần 2: **0** (`82` trùng).
  - `TỔNG HỢP 3.1 RESULTS - UYÊN.xlsx` (`Uyên`): sheet `3.1 ` → **342 dòng mới**, lần 2: **0** (`342` trùng).
  - `TRACKING IN ÉP - HÀ.xlsx` (`Hà`): sheet `Sheet1` → **29 dòng mới**, lần 2: **0** (`30` trùng).
  - `Tracking Đế nhập kho - HÀ.xlsx` (`Hà`): sheet `DE` → **355 dòng mới**, lần 2: **0** (`400` trùng).
  - `TRACKING 3.1 CHỊ HÀ SHEET 3; MÀU ĐỎ LÀ MỤC FAIL.xlsx` (`Hà`): sheet `Sheet3` → **247 dòng mới**, lần 2: **0** (`267` trùng).
  - `TRACKING BẢO CLAIMS.xlsx` (`Bảo`): sheet `2026 (Dismissed)`, `2026` → **29 dòng mới** (26 active + 4 miễn phạt), lần 2: **0** (`29` trùng).
- **Build & Test:** `npm run typecheck` (0 lỗi), `vitest` (`6/6`), `npm run build` (`48/48` routes).

## `[2026-12-22]` — Xem trước dữ liệu Excel trước khi xác nhận Upload (`v2.5.3`)
- **API `src/app/api/import/tracking/route.ts`:** Thêm chế độ **`preview=1`** hoàn toàn không ghi vào DB hay RAM singleton (`globalThis.__tbsQmsMemoryStoreV2`), trả về `sheets`, `mappedColumns`, `columns`, `readyCount`, `dupCount`, `skippedCount` và tối đa `20` dòng mới + `8` dòng trùng/bỏ qua.
- **UI `src/components/TrackingUploadButton.tsx`:** Quy trình **2 bước**: chọn file `.xlsx` → mở modal **Xem trước dữ liệu trước khi upload** (`max-w-5xl`, hiển thị rõ sheet đã chọn, ánh xạ cột, số lượng Mới/Trùng/Bỏ qua, bảng xem thử từng dòng kèm badge) → bấm **`Xác nhận upload`** mới thực sự lưu dữ liệu.
- **Trạng thái kiểm thử:** **PASS** — `typecheck` (0 lỗi), `vitest` (`6/6`), `build` (`48/48` routes), test `preview=1` trên 3 file gốc (`Hằng` 58 mới, `Long Prop 65` 397 mới / 3 trùng, `Bảo Claims` 29 mới — kiểm tra lặp lại trả `58/0`, chứng minh RAM không bị ghi nhầm).

## `[2026-12-22]` — Kết nối Supabase Cloud Persistence (`qms_app_state`) & Đồng bộ Vercel (`v2.6.0`)
- **Hạ tầng Supabase (`mkxlcqtkbtkngrgtapiv`):**
  - Đã cấu hình `.env` & `.env.local` (bảo mật qua `.gitignore`, thêm `database info.txt` vào `.gitignore`), mã hóa ký tự đặc biệt `@` → `%40` trong mật khẩu DB.
  - Khắc phục lệch phiên bản Prisma (`@prisma/client@6.19.3` khớp `prisma@6.19.3`), đẩy thành công **17 bảng** (`npx prisma db push`, `76.15s`), chạy xong `npm run db:seed` và [001_init_qms.sql](file:///d:/tbs_qc/supabase/migrations/001_init_qms.sql) (RLS 17 bảng + bucket `qms-evidence`).
  - Tối ưu [seed.ts](file:///d:/tbs_qc/prisma/seed.ts) sang ghi lô `createMany({ skipDuplicates: true })` kèm log tiến độ `[1/13] → [13/13]`.
- **Lưu trữ Cloud trực tiếp qua Supabase HTTPS (không nghẽn pool Serverless Vercel):**
  - Mới: [002_cloud_state.sql](file:///d:/tbs_qc/supabase/migrations/002_cloud_state.sql) (bảng `public.qms_app_state`, bật RLS chặn anon — chỉ `SUPABASE_SERVICE_ROLE_KEY` server-side truy cập).
  - Nâng cấp [store.ts](file:///d:/tbs_qc/src/lib/server/store.ts): bổ sung `isSupabaseCloudEnabled()`, `ensureCloudStoreLoaded()` (TTL 5s đồng bộ đa instance Vercel), `flushCloudStore()`, `waitForCloudFlush()`, giữ nguyên fallback an toàn khi bảng chưa tạo hoặc offline.
  - Tích hợp `ensureCloudStoreLoaded()` vào `src/lib/auth.ts` (`getSessionFromCookies`) & `login/route.ts`; gọi `await waitForCloudFlush()` ở các route ghi chính (`login`, `import/tracking`, `auth/change-password`, `admin/users/password`, `inspections/qc`, `inspections/qc/[id]`, `lab`, `claims`).
- **Build & Test:** **PASS** — `typecheck` (0 lỗi), `vitest` (`6/6`), `build` (`48/48` routes, nạp `.env.local, .env`).

## `[2026-12-22]` — Chuyển sang Dữ liệu Thật trên Supabase (Xóa sạch Demo) & Biểu đồ Cá nhân hóa theo từng Vai trò (`v3.0.0`)
- **Xóa sạch dữ liệu mẫu trên cả local & Supabase (`0` bản ghi giả):**
  - Đã xóa sạch `qcInspections`, `cfaInspections`, `claims`, `capItems`, `recycleRecords`, `labTests`, `criticalPoints`, `smartAlerts`, `auditLogs` trên [tbs-qms-local-v2.json](file:///d:/tbs_qc/data/tbs-qms-local-v2.json), bảng `public.qms_app_state` và 9 bảng giao dịch PostgreSQL trên Supabase.
  - **Giữ nguyên dữ liệu gốc:** 15 tài khoản thật, 6 khu/tổ/công đoạn, 141 mã lỗi chuẩn, `chainKpis`, `exchangeRateVnd`.
  - Chỉnh [store.ts](file:///d:/tbs_qc/src/lib/server/store.ts): bổ sung `createEmptyMasterState()`, bỏ tự nạp lại `lab-pipe-*` demo rows để deploy mới không bao giờ sinh dữ liệu giả.
- **Đảm bảo đổi mật khẩu lưu bền vững & dùng ngay đa thiết bị:**
  - `POST /api/auth/login` gọi `ensureCloudStoreLoaded(true)` luôn lấy bản mới nhất từ Supabase Cloud.
  - `applyNonDestructiveMigrations()` tuyệt đối giữ nguyên `passwordHash`, `passwordEnc`, `lastLoginAt`, `isActive`.
  - Bổ sung `await waitForCloudFlush()` tại `src/app/api/admin/users/route.ts` (`CREATE`, `UPDATE`, `RESET_PASSWORD`).
- **Biểu đồ & KPI thực tế theo từng người ([workspace/route.ts](file:///d:/tbs_qc/src/app/api/analytics/workspace/route.ts) + [RoleChartsPanel.tsx](file:///d:/tbs_qc/src/components/RoleChartsPanel.tsx)):**
  - **QA (Hiền CFM, Điệp Chi tiết, Oai Vật tư, Thoa Mũ/Đế/TP):** Số lượng Đạt vs Không đạt + Top lỗi nhiều nhất (hiển thị cho Admin, Cô Tâm, anh Bảo và từng QA).
  - **Chị Tân (`LAB_TAN_CUT`):** Không hiển thị dashboard — chỉ ghi nhận số lượng cắt + nút tải mẫu `lab-tan` + nút thả file Excel có xem trước.
  - **Chị Hằng & Chị Hải:** Số liệu gửi test hằng ngày + bộ lọc **Nhà cung cấp / Loại liệu / Hãng**.
  - **Anh Hiệu:** Xác nhận 1-click + biểu đồ số mẫu test hằng ngày.
  - **Chị Uyên (3.1) & Chị Hà (3.2 / Đế):** Biểu đồ Đạt vs Không đạt + Top lỗi nhiều nhất; danh sách kết quả dùng chung cho **Uyên / Hà / Long**.
  - **Anh Long (Prop 65):** Biểu đồ Prop 65 theo ngày (PASS / FAIL / Chờ).
  - **Anh Vũ (`LAB_MANAGER`):** Xem toàn bộ thông tin & biểu đồ phòng LAB.
  - **Anh Bảo (`CLAIMS_MANAGER`):** Biểu đồ Claims theo mẫu Excel (Charge back USD theo tháng Active/Miễn phạt, Top Style, Quốc gia, Top lỗi) + xem được biểu đồ QA.
  - **Admin & Cô Tâm:** Xem toàn bộ biểu đồ QA/LAB/Claims + **Hiệu suất làm việc trong tuần** của cả 15 nhân sự.

### Ghi chú / Backlog đã hoàn thành (`2026-12-23`)
- [x] **Tách `Prop 65 (Cd / Pb)` ra khỏi modal "Nhập kết quả LAB" (`src/app/(app)/lab/page.tsx`)** và gom **Prop 65 + RSL** thành trang riêng **`/prop65-rsl`** (`v3.1.0`).

## `[2026-12-23]` — Trang Riêng Báo Cáo Prop 65 & RSL (`v3.1.0`)
- **Trang mới [prop65-rsl/page.tsx](file:///d:/tbs_qc/src/app/(app)/prop65-rsl/page.tsx) & Menu [AppShell.tsx](file:///d:/tbs_qc/src/components/AppShell.tsx):**
  - Chỉ hiển thị cho **Anh Long (`LAB_LONG_PROP65`), Anh Vũ (`LAB_MANAGER`), Admin và Cô Tâm (`DIRECTOR`)**.
  - 6 thẻ KPI (`Tổng`, `Hôm nay`, `Prop 65`, `RSL`, `PASS/Complete`, `FAIL/Chờ`) + **biểu đồ cột chồng theo ngày (30 ngày gần nhất)** để theo dõi chính xác **1 ngày làm bao nhiêu báo cáo**.
  - Hỗ trợ **Upload Excel có xem trước** cho cả **`module="PROP65"`** lẫn **`module="RSL"`** ([import/tracking/route.ts](file:///d:/tbs_qc/src/app/api/import/tracking/route.ts), [TrackingUploadButton.tsx](file:///d:/tbs_qc/src/components/TrackingUploadButton.tsx)), tải mẫu trắng **`lab-prop65`** / **`lab-rsl`**, xuất báo cáo thực tế và nhập tay nhanh.
- **Dọn gọn modal chung [lab/page.tsx](file:///d:/tbs_qc/src/app/(app)/lab/page.tsx):** Gỡ 2 ô `Prop 65 — Cd` & `Prop 65 — Pb` khỏi popup "Nhập kết quả LAB" chung và thay bằng link chuyển sang `/prop65-rsl`.

## `[2026-12-23]` — Admin Xóa Hàng Loạt theo Mục/Ngày, Tách Hẳn Tân, Đồng Bộ Quyền Uyên=Hà & Đổi Đơn Vị Kiểm Da sang `Feet` (`v3.2.0`)
- **Admin xóa dữ liệu hàng loạt ([bulk-delete/route.ts](file:///d:/tbs_qc/src/app/api/admin/bulk-delete/route.ts) + [admin/page.tsx](file:///d:/tbs_qc/src/app/(app)/admin/page.tsx)):**
  - Chọn từng mục (`QA`, `LAB_ALL`, `LAB_FLOW`, `PROP65`, `RSL`, `TAN_CUT`, `CLAIMS`, `CFA`, `CAP`, `RECYCLE`, `ALL`) và tùy chọn khoảng ngày `Từ ngày → Đến ngày` (để trống = xóa toàn bộ mục đó).
  - Xóa được **mọi trạng thái** (kể cả mẫu đang test, chờ kết quả, Retest), có nút **`Kiểm tra số lượng sẽ xóa`** (dry-run), ghi Audit Log `SOFT_DELETE` và đồng bộ thẳng lên Supabase.
- **Tách hẳn Tân cắt liệu khỏi luồng LAB Test ([api/lab/route.ts](file:///d:/tbs_qc/src/app/api/lab/route.ts), [import/tracking/route.ts](file:///d:/tbs_qc/src/app/api/import/tracking/route.ts)):**
  - Ghi nhận của chị Tân lưu riêng (`poNumber = "TAN_CUT"`, `workflowStage = "COMPLETED"`, `result = "PASS"`), **tuyệt đối không đẩy sang hàng đợi test của Hiệu/Uyên/Hà/Long**.
- **Đồng bộ quyền truy cập LAB của chị Uyên giống chị Hà ([api/lab/route.ts](file:///d:/tbs_qc/src/app/api/lab/route.ts)):**
  - Toàn bộ `RESULT_SCOPES` (`Uyên`, `Hà`, `Long`) cùng truy cập đầy đủ các hàng đợi `readyForTest`, `testing`, `pendingResult`, `pendingRetests` của luồng 3.1/3.2 (đã lọc bỏ `TAN_CUT`, `PROP65`, `RSL`).
- **Đổi đơn vị kiểm da từ `Mét / Yard` sang `Feet` ([qms.ts](file:///d:/tbs_qc/src/types/qms.ts), [qc-check/page.tsx](file:///d:/tbs_qc/src/app/(app)/qc-check/page.tsx), [import/tracking/route.ts](file:///d:/tbs_qc/src/app/api/import/tracking/route.ts)):**
  - `UNIT_LABELS.MET = "Feet"`, dropdown hiển thị `Feet`, import Excel tự nhận diện `feet` / `ft` / `sqft` / `sf`.

## `[2026-12-23]` — Mẫu Tracking QA có Dropdown Mã Lỗi (Oai / Điệp / Hiền) & Bổ Sung Ảnh Lỗi Sau (`v3.3.0`)
- **3 Mẫu Excel trắng có ô thả chọn Mã lỗi ([tracking-template/route.ts](file:///d:/tbs_qc/src/app/api/export/tracking-template/route.ts), [qc-check/page.tsx](file:///d:/tbs_qc/src/app/(app)/qc-check/page.tsx)):**
  - `qa-oai`: dropdown `V01–V20` + ĐVT có `Feet`.
  - `qa-diep`: dropdown `C01–C20` & `I01–I21`.
  - `qa-hien`: dropdown `E01–E09` (`E07: Khác màu`, `E09: Khác màu đế`).
  - Dùng Data Validation trỏ trực tiếp sang vùng ô Sheet 2 (`'Hướng dẫn & Mã lỗi'!$A$...:$A$...`, áp dụng 150 dòng) nên không bao giờ bị giới hạn 255 ký tự trong Excel.
  - Nút tải trên `/qc-check` tự tải đúng mẫu tương ứng từng người (`Tải Mẫu Tracking (Dropdown lỗi)`).
- **Bổ sung ảnh lỗi sau khi Upload Excel ([qc/[id]/route.ts](file:///d:/tbs_qc/src/app/api/inspections/qc/[id]/route.ts), [records/page.tsx](file:///d:/tbs_qc/src/app/(app)/records/page.tsx)):**
  - Chỉ phiếu có `SL Lỗi > 0` và chưa có ảnh mới hiện nhãn cam **`Cần ảnh lỗi`**.
  - Thêm nút **`+ Bổ sung ảnh lỗi`** trong modal chi tiết `/records` (tự nén JPEG, chọn nhiều ảnh từ máy/camera, ghi Audit Log `UPLOAD_PHOTO`, **không làm tăng cờ sửa phiếu bất thường**).
- **Tinh chỉnh `v3.3.1`:**
  - **Chị Tân (`LAB_TAN_CUT`):** Chuyển hẳn sang trang **`/prop65-rsl`** (mục `Prop 65 · RSL · Cắt liệu (Tân)` trên [AppShell.tsx](file:///d:/tbs_qc/src/components/AppShell.tsx)) với **tab riêng `Cắt liệu (Tân)`**, **biểu đồ cắt liệu theo ngày riêng**, 3 thẻ KPI, form nhập nhanh, nút tải mẫu `lab-tan` 6 cột trống & `Upload Cắt liệu` — **tách biệt hoàn toàn khỏi `/lab`**.
  - **Anh Oai (`QA_OAI_MATERIAL`):** Đổi nhãn **`Mã Stock`** → **`Mã SAP`**, **`Pattern Name`** → **`Tên vật tư`** trên [qc-check/page.tsx](file:///d:/tbs_qc/src/app/(app)/qc-check/page.tsx), mẫu Excel `qa-oai` ([tracking-template/route.ts](file:///d:/tbs_qc/src/app/api/export/tracking-template/route.ts)) và tự động nhận diện khi upload ([import/tracking/route.ts](file:///d:/tbs_qc/src/app/api/import/tracking/route.ts)).

## `[2026-12-23]` — Tách Riêng Tab Cắt Liệu (Tân), Lọc Theo Ngày/Nhân Sự QA & Tìm Nhanh ID Bên LAB (`v3.4.0`)
- **Trang độc lập mới [tan-cut/page.tsx](file:///d:/tbs_qc/src/app/(app)/tan-cut/page.tsx) & Menu [AppShell.tsx](file:///d:/tbs_qc/src/components/AppShell.tsx):**
  - Tách hẳn **Cắt liệu — Thái Thị Tân** và **biểu đồ cắt liệu theo ngày** ra khỏi `/prop65-rsl` và `/lab`.
  - Tân đăng nhập vào thẳng `/tan-cut`, chỉ cắt liệu (`lab-tan` 6 cột, Upload Excel có xem trước, nhập tay nhanh, **lọc Từ ngày → Đến ngày**, Admin có icon xóa).
- **Dọn sạch [prop65-rsl/page.tsx](file:///d:/tbs_qc/src/app/(app)/prop65-rsl/page.tsx):** Chỉ còn đúng **Prop 65 & RSL** + thêm **bộ lọc Từ ngày → Đến ngày**.
- **Kho Phiếu kiểm [records/page.tsx](file:///d:/tbs_qc/src/app/(app)/records/page.tsx):**
  - Thêm bộ lọc **Nhân sự QA** (`Anh Oai`, `Chị Điệp`, `Chị Hiền`, `Chị Thoa` — Bảo xem `Oai / Điệp / Hiền`) và **Từ ngày → Đến ngày**.
  - Đồng bộ 4 thẻ KPI (`Tổng SL kiểm / Điểm lỗi`, `RFT trung bình`, `Nhắc nhở`) theo đúng danh sách đang lọc `visibleQcList`.
- **Phòng LAB [lab/page.tsx](file:///d:/tbs_qc/src/app/(app)/lab/page.tsx):**
  - Giữ đúng **luồng 3 bước**: **`Hằng/Hải → Hiệu (Bắt đầu test) → Long/Hà/Uyên (PASS/FAIL)`**.
  - Bổ sung thanh **tìm nhanh ID / Stock / SUB# / Material / Số phiếu** + **lọc Từ ngày → Đến ngày**, áp dụng đồng thời cho tất cả hàng đợi (`readyForTest`, `testing`, `pendingResult`, `pendingRetests`) và bảng tổng hợp.
- **Kiểm thử `v3.4.0`:**
  - `npm run typecheck`: **PASS** (0 lỗi).
  - `npm test`: **PASS** (2/2 files, 6/6 tests).
  - `npm run build`: **PASS** (52/52 routes, bao gồm `/tan-cut`).

## `[2026-12-24]` — Sửa Tải Ảnh Thư Viện QA & Mở Quyền Bảo Xem Chị Thoa + Chị Tân (`v3.4.1`)
- **Tải ảnh từ thư viện ([CameraCaptureModal.tsx](file:///d:/tbs_qc/src/components/CameraCaptureModal.tsx), [qc-check/page.tsx](file:///d:/tbs_qc/src/app/(app)/qc-check/page.tsx)):**
  - Gỡ `capture="environment"` và chuyển sang `<label>` native bọc `<input type="file" accept="image/*" className="sr-only" />` kèm reset `e.target.value = ""` để hoạt động ổn định trên cả iOS Safari / Android Chrome / Desktop.
  - Bổ sung nút **`Chọn ảnh`** trực tiếp ngay bên cạnh **`Chụp ảnh lỗi`** trên `/qc-check` (tự động nén JPEG & đóng dấu watermark, không cần mở camera).
- **Quyền xem cho Bảo (`CLAIMS_MANAGER`):**
  - **Chị Thoa (`u-thoa`):** Mở quyền xem, tải phiếu Excel và nhắc nhở trên [qc/route.ts](file:///d:/tbs_qc/src/app/api/inspections/qc/route.ts), [qc/[id]/route.ts](file:///d:/tbs_qc/src/app/api/inspections/qc/[id]/route.ts), [export/route.ts](file:///d:/tbs_qc/src/app/api/inspections/qc/[id]/export/route.ts), [remind/route.ts](file:///d:/tbs_qc/src/app/api/inspections/qc/[id]/remind/route.ts) và dropdown [records/page.tsx](file:///d:/tbs_qc/src/app/(app)/records/page.tsx).
  - **Chị Tân (`/tan-cut`):** Hiện mục `Cắt liệu (Tân)` trên [AppShell.tsx](file:///d:/tbs_qc/src/components/AppShell.tsx) và cho phép `CLAIMS_MANAGER` gọi `GET /api/lab?tanOnly=1` (chỉ trả về dữ liệu `TAN_CUT` / `CUT_MATERIAL`, không lộ hàng đợi test LAB).

## `[2026-12-24]` — Tích Hợp Groq AI Miễn Phí (`v3.4.2`)
- **Nối Groq API vào [ai-service.ts](file:///d:/tbs_qc/src/lib/server/ai-service.ts)** (chuẩn OpenAI-compatible `fetch("https://api.groq.com/openai/v1/chat/completions")`, không thêm package ngoài):
  - Thứ tự ưu tiên: **Groq (`GROQ_API_KEY`, mặc định `llama-3.3-70b-versatile`) → Gemini (`GEMINI_API_KEY`) → TBS Statistical 4M1E Engine**.
- Cập nhật `source: "groq" | "gemini" | "analytical-fallback"` trong [qms.ts](file:///d:/tbs_qc/src/types/qms.ts), hiển thị nhãn **`Groq AI`** trong [ai-copilot/page.tsx](file:///d:/tbs_qc/src/app/(app)/ai-copilot/page.tsx), cập nhật cờ `aiConfigured` tại [layout.tsx](file:///d:/tbs_qc/src/app/(app)/layout.tsx) & [me/route.ts](file:///d:/tbs_qc/src/app/api/auth/me/route.ts), và bổ sung `GROQ_API_KEY` / `GROQ_MODEL` vào [.env.example](file:///d:/tbs_qc/.env.example).

## `[2026-12-24]` — Nhập Thẳng Số Feet OK/Lỗi (Anh Oai) & Hỗ Trợ Nhiều TBS No Trong 1 Claim/QIR (`v3.4.3`)
- **Anh Oai ([qc-check/page.tsx](file:///d:/tbs_qc/src/app/(app)/qc-check/page.tsx)):** Thay nút `+1 / +5` và `- / +1` bằng ô nhập số trực tiếp **`Số feet OK`** và **`Số feet lỗi`**.
- **Claims Bảo ([api/claims/route.ts](file:///d:/tbs_qc/src/app/api/claims/route.ts), [claims/page.tsx](file:///d:/tbs_qc/src/app/(app)/claims/page.tsx)):**
  - Chuẩn hóa nhiều **`TBS No`** (phân tách bằng `,` `;` `/` hoặc xuống dòng, tự loại trùng & viết in hoa) trên cùng 1 **`QIR#`**.
  - Hiển thị từng `TBS No` thành nhãn xanh riêng + nút **`+ TBS`** sửa/bổ sung nhanh ngay trên dòng Claim (lưu vết vào `editHistory`) + tìm kiếm được theo `TBS No`.
- **Gộp theo `QIR#` cả khi Import Excel lẫn Hiển thị (`v3.4.4`):**
  - Sửa [import/tracking/route.ts](file:///d:/tbs_qc/src/app/api/import/tracking/route.ts): Bỏ ghép `(${tbsNo})` vào `claimNo`; gộp mọi dòng trùng `QIR#` thành **1 Claim duy nhất** (gom đủ `TBS No`, cộng `Qty`, `Claim Qty`, `USD`).
  - Sửa [api/claims/route.ts](file:///d:/tbs_qc/src/app/api/claims/route.ts): Tự động gộp các bản ghi cũ dạng `QIR# XXX (TBS)` khi trả về `GET`, giảm đúng **22 → 17 Claim** ngay cả trước khi upload lại Excel.
  - Sửa [qc-check/page.tsx](file:///d:/tbs_qc/src/app/(app)/qc-check/page.tsx): Đổi đơn vị mặc định của **Anh Oai** từ `TAM` → `MET` (**`Feet`**).
  - Sửa [tracking-template/route.ts](file:///d:/tbs_qc/src/app/api/export/tracking-template/route.ts): Thêm **`KHÁC — Lỗi khác (tự ghi)`** và bật `showErrorMessage: false` cho cả **4 mẫu Excel QA**.

## `[2026-12-24]` — Quyền Chỉnh Sửa, Xóa & Lùi Bước LAB Cho Vũ & Admin (`v3.5.0`)
- **Backend [api/lab/route.ts](file:///d:/tbs_qc/src/app/api/lab/route.ts):**
  - Thêm action **`MANAGER_EDIT`** dành cho **Trưởng phòng LAB (`LAB_MANAGER` — Lê Trường Vũ)** & **Admin (`ADMIN`)**: sửa mọi thông tin phiếu, đổi `facility`, `result`, **lùi/chuyển bất kỳ trạng thái luồng nào** (`READY_FOR_TEST`, `TESTING`, `TESTED_PENDING_RESULT`, `FAIL_WAIT_RETEST`, `COMPLETED`), tự động đồng bộ cờ `isFinalPass` / `failureCode` / `samplesFailed` và ghi **Audit Log**.
  - Mở quyền cho **Vũ** ngang **Admin** trên `START_TEST`, `FINISH_TEST_PENDING_RESULT`, `ENTER_RESULT`, `MARK_CUT` và **`DELETE /api/lab`**.
- **Giao diện [lab/page.tsx](file:///d:/tbs_qc/src/app/(app)/lab/page.tsx):**
  - Bỏ chế độ `isReadOnly` cho `LAB_MANAGER` (chỉ còn `DIRECTOR` chỉ xem).
  - Thêm icon **Bút chì (`Pencil`)** cạnh icon **Thùng rác (`Trash2`)** ở bảng chính cho **Vũ & Admin** → mở modal **`Chỉnh sửa / Lùi bước phiếu LAB`** có 4 nút chuyển nhanh 1 chạm: `← Lùi về Chờ Hiệu test`, `← Lùi về Chờ nhập KQ`, `Cần Retest (FAIL)`, `Hoàn thành (PASS)`.

## `[2026-12-24]` — Xoay Vòng 5 Ảnh TBS Login, Gộp Tab Prop65/RSL/Cắt Liệu & Nâng Cấp Admin (`v3.6.0`)
- **Login ([login/page.tsx](file:///d:/tbs_qc/src/app/login/page.tsx)):** Sao chép `hình tbs 1..5.jpg` vào `public/images/tbs-1.jpg` … `tbs-5.jpg`; mỗi lần mở trang đăng nhập tự động xoay vòng `1 → 2 → 3 → 4 → 5 → 1` qua `localStorage`.
- **Gộp 1 tab `Prop 65 · RSL · Cắt liệu (Tân)` ([prop65-rsl/page.tsx](file:///d:/tbs_qc/src/app/(app)/prop65-rsl/page.tsx), [AppShell.tsx](file:///d:/tbs_qc/src/components/AppShell.tsx)):**
  - Biểu đồ cột chồng theo ngày gom cả `Prop 65`, `RSL`, `Cắt liệu (Tân)` kèm 4 sub-tab lọc nhanh; `/tan-cut` tự redirect sang `/prop65-rsl?tab=TAN_CUT`.
  - Vẫn giữ tách biệt hoàn toàn khỏi luồng test 3 bước `/lab`.
- **Quản trị tài khoản Admin ([admin/page.tsx](file:///d:/tbs_qc/src/app/(app)/admin/page.tsx), [api/admin/users/route.ts](file:///d:/tbs_qc/src/app/api/admin/users/route.ts)):**
  - Thêm nút **`Đổi MK`** trực tiếp cho từng user (`PATCH action: "SET_PASSWORD"`, ghi Audit Log & đồng bộ Cloud) bên cạnh **`Xem`** & **`Reset`**.
  - Form **Thêm nhân sự** bổ sung chọn **`taskScope` (vị trí/phạm vi quyền)**, **`Chức danh`**, **`Quyền CFA (AQL)`**, và **`Truy cập LAB`**.

## `[2026-12-24]` — Retest Xem Full/Sửa, Default CFM Chị Hiền & Tài Khoản Sourcing (`v3.6.1`)
- **LAB Retest ([lab/page.tsx](file:///d:/tbs_qc/src/app/(app)/lab/page.tsx)):**
  - Thêm nút **`Xem tất cả X báo cáo (+Y) / Thu gọn`** để xem hết toàn bộ phiếu chờ Retest (không bị cắt ở 6 phiếu).
  - Bổ sung nút **`Sửa / Lùi bước` (`Pencil`)** và **`Xóa` (`Trash2`)** ngay trên từng thẻ Retest cho **Vũ (`LAB_MANAGER`) & Admin**.
- **Chị Hiền (`u-hien`):**
  - Tự động gán mặc định **`Kiểm giày CFM (Conform)`** khi upload tracking thiếu cột khu vực/tổ ([import/tracking/route.ts](file:///d:/tbs_qc/src/app/api/import/tracking/route.ts)), tự backfill các phiếu cũ ([store.ts](file:///d:/tbs_qc/src/lib/server/store.ts)) và chuẩn hóa hiển thị trên [records/page.tsx](file:///d:/tbs_qc/src/app/(app)/records/page.tsx) (không cần sửa file Excel tracking).
- **Tài khoản khách Đội Sourcing (`SOURCING_VIEWER`):**
  - Cấp sẵn tài khoản `sourcing@tbsgroup.vn` / mật khẩu gốc `Tbs@2026` (`u-sourcing`, tự đồng bộ qua migration trong `store.ts`).
  - **Chỉ xem (Read-only)** duy nhất phiếu vật tư của **Anh Oai (`u-oai`)**, chặn toàn bộ thao tác sửa/xóa/tạo mới và các module khác.
  - Trên [records/page.tsx](file:///d:/tbs_qc/src/app/(app)/records/page.tsx) thêm 3 tab tách biệt: **`Tất cả phiếu`** · **`Phiếu OK — 0 lỗi`** · **`Phiếu Lỗi — Cần xử lý NCC`** (tự mở mặc định tab **Phiếu Lỗi** khi Sourcing đăng nhập).

## `[2026-12-25]` — Vá Khẩn Cấp Supabase Egress/Overwrite & Tích Hợp Google Drive 5 TB (`v3.7.0`)
- **Bảo vệ dữ liệu & giảm >98% egress ([store.ts](file:///d:/tbs_qc/src/lib/server/store.ts)):**
  - Tăng `CLOUD_TTL_MS` từ `5s` → `60s`, chỉ truy vấn `updated_at` (~40 byte) trước khi tải `state_json`.
  - Gỡ bỏ hoàn toàn việc tự ghi đè `createEmptyMasterState()` lên Supabase khi đọc lỗi / rỗng.
- **Tích hợp Google Drive 5 TB (Backup / Restore / Ảnh lỗi):**
  - Script dán sẵn: [GOOGLE_DRIVE_SCRIPT.gs](file:///d:/tbs_qc/docs/GOOGLE_DRIVE_SCRIPT.gs).
  - Server helper: [gdrive.ts](file:///d:/tbs_qc/src/lib/server/gdrive.ts) & API Admin [backup/route.ts](file:///d:/tbs_qc/src/app/api/admin/backup/route.ts).
  - Tự động đẩy ảnh minh chứng lỗi sang Google Drive (nếu đã cấu hình `GDRIVE_WEBHOOK_URL` + `GDRIVE_SECRET`) tại [qc/[id]/route.ts](file:///d:/tbs_qc/src/app/api/inspections/qc/[id]/route.ts), giữ fallback base64 nếu chưa cấu hình.
  - Thêm khung **`Sao lưu & Khôi phục dữ liệu (Google Drive 5 TB)`** trong [admin/page.tsx](file:///d:/tbs_qc/src/app/(app)/admin/page.tsx) với 3 nút: **`Tải Backup JSON về máy`**, **`Sao lưu lên Google Drive ngay`**, **`Khôi phục từ file Backup (.json)`**.

## `[2026-12-25]` — Nạp Dữ Liệu Tuần (`21/12` → `25/12`) Từ `tbs-qa lỗi` & Tự Động Sao Lưu Google Drive 5 TB (`v3.8.0`)
- **Bảo vệ repo ([.gitignore](file:///d:/tbs_qc/.gitignore)):** Thêm `tbs-qa lỗi/` để không commit ảnh và file Excel gốc lên GitHub.
- **Tự động sao lưu Google Drive 5 TB:**
  - Tạo [cron/backup/route.ts](file:///d:/tbs_qc/src/app/api/cron/backup/route.ts) & [vercel.json](file:///d:/tbs_qc/vercel.json) (chạy định kỳ **`23:00` giờ VN / `16:00 UTC`** mỗi đêm: tự chuyển ảnh base64 tồn đọng lên Google Drive + lưu `TBS_QMS_auto_backup_YYYY-MM-DD.json`).
  - Thêm cơ chế backup ngầm không chặn trong [store.ts](file:///d:/tbs_qc/src/lib/server/store.ts) (tự lưu `TBS_QMS_daily_YYYY-MM-DD.json` 1 lần/ngày VN ngay sau khi flush Supabase thành công).
- **Nạp dữ liệu thật từ `d:\tbs_qc\tbs-qa lỗi\` lên Supabase (`21/12` → `25/12`), giữ nguyên 16 tài khoản, 15 Claims và dữ liệu hiện có:**
  - **QA (92 phiếu tổng, 41 ảnh, số lỗi > đạt cho từng nhân sự & toàn bộ phận):**
    - Anh Oai (`u-oai`): +13 phiếu lỗi ảnh thật (Mã SAP `WL15848`–`WL15860`, đơn vị `Feet`) + 4 phiếu OK.
    - Chị Hiền (`u-hien`): +8 phiếu lỗi ảnh thật (`Kiểm giày CFM (Conform)`, mã `J`/`S`/`P`) + 2 phiếu OK.
    - Chị Thoa (`u-thoa`): +7 phiếu lỗi ảnh thật (Saucony `S2041`–`S2047`) + 2 phiếu OK.
    - Chị Điệp (`u-diep`): +4 phiếu lỗi ảnh thật (In/Ép Saucony `S3011`–`S3014`) + 2 phiếu OK.
  - **LAB (173 bản ghi tổng, 11 file Excel thật):**
    - Hằng/Hải: 20 (chia đủ 3 bước: Chờ Hiệu test / Chờ nhập KQ / PASS).
    - Tân Cắt liệu (`TAN_CUT`): 20 (10 Merrell + 10 Saucony, tách khỏi `/lab`).
    - Uyên: 33 (15 3.1 + 10 Retest + 8 Slip).
    - Hà: 28 (10 In/Ép + 10 Đế 3.4 + 8 Compounds 3.1).
    - Long: 12 (3.2) + 15 Prop 65 + 10 RSL.
- **Kiểm thử `v3.8.0`:**
  - `npm run typecheck`: **PASS** (0 lỗi).
  - `npm run build`: **PASS** (**53/53 routes**, bao gồm `/api/cron/backup`).
