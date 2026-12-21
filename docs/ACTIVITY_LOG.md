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

---

### 3. Việc tiếp theo cần làm
1. Lấy ý kiến Giám đốc chiều nay để bổ sung/chỉnh sửa danh mục mã lỗi, công đoạn hoặc biểu mẫu riêng của TBS (cập nhật trực tiếp trong `/admin` hoặc `src/lib/server/seed-data.ts`).
2. Kết nối **Supabase** (`DATABASE_URL`, `DIRECT_URL`, Storage `qms-evidence`), gắn `GEMINI_API_KEY` và nâng cấp `next` lên bản vá `CVE-2025-66478` trước khi deploy production trên **Vercel**.
