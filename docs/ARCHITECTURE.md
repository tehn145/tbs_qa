# KIẾN TRÚC HỆ THỐNG (SYSTEM ARCHITECTURE)

> **Hệ thống QMS — TBS Group (Trung tâm Giày Mẫu)**  
> **Cập nhật lần cuối:** `2026-12-21`  
> **Phiên bản kiến trúc:** `v2.3.0` (Đồng bộ hoàn toàn `prisma/schema.prisma`, `prisma/seed.ts`, `supabase/migrations/001_init_qms.sql`: 6 vai trò, 15 `TaskScope`, 2 phòng LAB `LAB_31`/`LAB_32`, 141 mã lỗi, 35 mã lỗi LAB, bảng `cap_items`, `recycle_records`, `lab_tests`, RLS toàn bộ 17 bảng)

---

## 1. Tech Stack Đề xuất (Enterprise-ready, PWA & Camera mượt)

Lựa chọn tối ưu cho một ứng dụng QMS nội bộ hiện đại, vừa chạy mượt trên **tablet/điện thoại ngoài xưởng** (Camera + Watermark + Offline PWA + QR Scan), vừa đủ mạnh cho **Dashboard Điều hành & Báo cáo PDF/Excel** của Sếp:

| Lớp | Công nghệ đề xuất | Lý do lựa chọn |
|---|---|---|
| **Frontend + BFF** | **Next.js 15 (App Router) + React 19 + TypeScript (Strict)** | Full-stack thống nhất 1 codebase, SSR/RSC nhanh, API Route Handlers bảo mật API Key Gemini & Auth cookie |
| **UI & Styling** | **Tailwind CSS v4 + shadcn/ui + Lucide Icons** | Thiết kế Enterprise sắc nét, responsive tablet/desktop, nhẹ, dễ tùy biến Theme sáng/tối & chuẩn chạm 44px cho QC |
| **State & Data Sync** | **TanStack Query v5 + Zustand + Dexie.js (IndexedDB)** | Cache mượt, auto-refresh RFT realtime, hàng đợi offline-first cực ổn định trên mobile |
| **PWA** | **Serwist (Workbox for Next.js)** | Cài đặt như app thật trên Android/iOS, cache app shell, sync nền khi Wi-Fi hồi phục |
| **Camera, Watermark & QR** | **HTML5 `getUserMedia` + Canvas 2D API + `html5-qrcode` / `@zxing/browser`** | Chụp trực tiếp trong app (hỗ trợ cả fallback `<input capture>`), đóng dấu watermark + nén JPEG/WebP ngay trên thiết bị, quét QR/Barcode SO/PO/Style siêu nhanh |
| **Biểu đồ & Heatmap** | **Apache ECharts (`echarts` + wrapper React)** | Hỗ trợ mượt Line, Bar, **Pareto Dual-Axis**, **Heatmap Công đoạn × Khung giờ**, zoom/tooltip sắc nét, dễ xuất ảnh chèn vào PDF |
| **Database** | **PostgreSQL 16** (tùy chọn **Supabase** managed hoặc Docker self-hosted nội bộ TBS) | Toàn vẹn quan hệ tốt, JSONB lưu `edit_history` linh hoạt, đánh index đa chiều cho Dashboard nhanh, hỗ trợ Realtime subscription |
| **ORM & Validation** | **Prisma ORM** (hoặc Drizzle) + **Zod** | Type-safe xuyên suốt từ DB → API → UI, migration rõ ràng |
| **Lưu trữ Ảnh (Storage)** | **S3-compatible Object Storage** (Supabase Storage / MinIO nội bộ / Cloudflare R2) | Tách rời file nhị phân khỏi DB, cấp Signed URL bảo mật |
| **Xác thực & RBAC** | **Custom HMAC-SHA256 JWT HTTP-only (45 phút idle timeout) + bcrypt + AES-256-GCM vault (Admin-only)** | Phân tách 6 vai trò (`ADMIN`, `DIRECTOR`, `LAB_MANAGER`, `CLAIMS_MANAGER`, `QA`, `QA_LAB`) & 15 `TaskScope` cá nhân hóa ("ai chỉ làm việc của người đó") |
| **AI Integration** | **Google Gemini API (`@google/genai`)** qua Server Route Handler | Bảo mật key phía server, Structured Outputs (JSON Schema) cho báo cáo 4M1E, hỗ trợ streaming chat cho AI Copilot |
| **Export Excel / PDF** | **ExcelJS** (`.xlsx` có định dạng, tổng hợp, màu sắc, logo) + **Print CSS / Playwright PDF (hoặc `@react-pdf/renderer`)** | Xuất Excel chuẩn quản trị nhà máy & bản in A4 sắc nét gồm biểu đồ + nhận định AI |

> **Phương án triển khai ĐÃ CHỐT:**
> - **Hosting & API Server:** **Vercel** (HTTPS tự động, hỗ trợ mượt Camera API & Service Worker PWA ngoài xưởng).
> - **Database, Storage & Realtime:** **Supabase** (PostgreSQL 16 + Supabase Storage Signed URLs + RLS policies).
> - **Local Development Fallback:** Khi chưa cấu hình `DATABASE_URL` trong `.env.local`, hệ thống chạy chế độ Repository cục bộ có seed đầy đủ dữ liệu Trung tâm Giày Mẫu và tự chuyển sang PostgreSQL/Supabase ngay khi thêm biến môi trường.
> - **AI Fallback:** Khi chưa cấu hình `GEMINI_API_KEY`, dịch vụ phân tích 4M1E và AI Copilot chạy động cơ phân tích thống kê có cấu trúc trên dữ liệu thực của xưởng; khi có key sẽ gọi trực tiếp **Google Gemini API (`@google/genai`)**.

---

## 2. Sơ đồ Kiến trúc Tổng thể

```mermaid
flowchart TB
    subgraph Client["Thiết bị người dùng (PWA)"]
        QC["Tablet / Mobile QC<br/>(Camera, Watermark, QR, Offline Queue)"]
        MGR["Laptop / Tablet Trưởng xưởng<br/>(RFT Realtime, Trọng điểm, Duyệt)"]
        DIR["Desktop / iPad Giám đốc<br/>(Dashboard, AI Copilot, Audit, Export)"]
    end

    subgraph Edge["Offline & Local Layer"]
        SW["Service Worker (Serwist)"]
        IDB["IndexedDB (Dexie.js)<br/>Phiếu chờ đồng bộ + Blob ảnh"]
    end

    subgraph Server["Next.js App Server (BFF & API Layer)"]
        AUTH["Auth & RBAC Middleware"]
        API["REST API Route Handlers<br/>(Zod Validation + Audit Logger)"]
        AQL["AQL Engine<br/>(ISO 2859-1 / ANSI Z1.4)"]
        ALERT["Smart Alert Engine<br/>(RFT Threshold & 3x Repeat)"]
        EXPORT["Export Engine<br/>(ExcelJS / PDF A4)"]
        AI["AI Gateway Service<br/>(Gemini API - Structured 4M1E)"]
    end

    subgraph Data["Data & External Layer"]
        PG[("PostgreSQL 16<br/>Master Data, Inspections,<br/>Audit Trail, Claims")]
        OBJ[("Object Storage<br/>(S3 / Supabase / MinIO)<br/>Ảnh Watermark")]
        GEM["Google Gemini API"]
    end

    QC --> SW
    SW <--> IDB
    QC --> AUTH
    MGR --> AUTH
    DIR --> AUTH
    AUTH --> API
    API --> AQL
    API --> ALERT
    API --> EXPORT
    API --> AI
    API <--> PG
    API <--> OBJ
    AI <--> GEM
```

---

## 3. Thiết kế Cơ sở Dữ liệu (ERD & Schema cốt lõi)

```mermaid
erDiagram
    users ||--o{ user_workshops : assigned_to
    workshops ||--o{ user_workshops : has
    workshops ||--o{ lines : contains
    workshops ||--o{ stages : defines
    defect_categories ||--o{ defect_codes : groups

    workshops ||--o{ qc_inspections : records
    lines ||--o{ qc_inspections : records
    stages ||--o{ qc_inspections : records
    users ||--o{ qc_inspections : created_by

    qc_inspections ||--o{ inspection_defects : logs
    defect_codes ||--o{ inspection_defects : classifies
    inspection_defects ||--o{ inspection_photos : attaches

    workshops ||--o{ cfa_inspections : audits
    cfa_inspections ||--o{ inspection_defects : logs
    cfa_inspections ||--o{ inspection_photos : attaches

    style_critical_points ||--o{ style_critical_photos : shows
    quality_claims ||--o{ claim_attachments : includes
    users ||--o{ audit_logs : performs
```

### Danh sách Bảng & Trường Cốt lõi

#### A. Tổ chức & Người dùng
- `users`: `id`, `employee_code` (unique), `full_name`, `title`, `email` (unique), `password_hash`, `password_enc`, `password_changed_at`, `role` (`ADMIN` | `DIRECTOR` | `LAB_MANAGER` | `CLAIMS_MANAGER` | `QA` | `QA_LAB`), `task_scope`, `can_cfa`, `lab_access`, `is_active`, `avatar_url`, `last_login_at`, `created_at`, `updated_at`
- `workshops`: `id`, `code` (VD: `CUT`, `STITCH`, `SOLE`, `LAST`, `FINISH`), `name`, `sort_order`, `rft_target_pct` (mặc định `95.0`), `rft_warning_pct` (mặc định `90.0`), `is_active`
- `user_workshops`: `user_id`, `workshop_id` (nhiều-nhiều, hỗ trợ Trưởng xưởng phụ trách 1 hoặc nhiều khu)
- `lines`: `id`, `workshop_id`, `code`, `name`, `is_active` (tổ/chuyền động cho xưởng mẫu)
- `stages`: `id`, `workshop_id`, `code`, `name`, `sort_order`, `is_active`

#### B. Danh mục Lỗi & Trọng điểm Mã giày
- `defect_categories`: `id`, `code`, `name` (VD: `Đường may`, `Keo & Vệ sinh`, `Phom & Cân đối`, `Vật liệu / Da`, `Đế & Ép đế`, `Hoàn thiện & Đóng gói`)
- `defect_codes`: `id`, `category_id`, `code` (unique, VD: `MAY-01`, `KEO-02`), `name`, `default_severity` (`MINOR` | `MAJOR` | `CRITICAL`), `applicable_workshop_ids`, `is_active`
- `style_critical_points`: `id`, `style_code`, `stage_id`, `sample_round` (`PROTO`/`SMS`/`FIT`/`CONFIRM`/`PP`/`OTHER`), `title`, `description`, `check_method`, `ok_photo_url`, `ng_photo_url`, `is_active`, `created_by`, `created_at`, `updated_by`, `updated_at`, `edit_history` (JSONB)

#### C. Phiếu QC Kiểm tra (In-line / End-line)
- `qc_inspections`:
  - Định danh & đồng bộ: `id`, `doc_no` (`QC-YYYYMMDD-XXXX`), `client_uuid` (unique — chống trùng offline sync)
  - Nghiệp vụ: `inspection_date`, `inspection_type` (`INLINE` | `ENDLINE`), `workshop_id`, `line_id`, `stage_id`, `so_number`, `style_code`, `sample_round`, `work_hour_slot` (VD: `07:30-08:30`, `08:30-09:30`...)
  - Số lượng: `checked_qty`, `passed_qty`, `defective_qty` (số đôi lỗi), `total_defects` (tổng điểm lỗi), `critical_count`, `major_count`, `minor_count`, `rft_pct`
  - Truy vết: `status` (`DRAFT` | `SUBMITTED` | `LOCKED`), `notes`, `created_by`, `created_by_snapshot` (JSONB: `{id, fullName, role}`), `created_at`, `updated_by`, `updated_at`, `edit_history` (JSONB), `is_suspicious_edit`, `is_deleted`

#### D. Phiếu CFA Kiểm hàng (Customer Final Audit — Chuẩn AQL)
- `cfa_inspections`:
  - Định danh & đồng bộ: `id`, `doc_no` (`CFA-YYYYMMDD-XXXX`), `client_uuid` (unique)
  - Lô hàng: `inspection_date`, `po_number`, `so_number`, `style_code`, `customer_name`, `workshop_id`, `line_id`, `lot_size`
  - Thiết lập AQL: `inspection_method` (`AQL` | `FULL_100`), `order_type` (`NORMAL` | `SPECIAL_DOUBLE`), `aql_level` (`LEVEL_II`), `aql_major` (mặc định `2.5`), `aql_minor` (mặc định `4.0`)
  - Kết quả tra bảng tự động: `code_letter`, `sample_size`, `critical_ac` (`0`), `critical_re` (`1`), `major_ac`, `major_re`, `minor_ac`, `minor_re`
  - Kết quả kiểm: `actual_checked_qty`, `critical_count`, `major_count`, `minor_count`, `result` (`PASS` | `FAIL`), `requires_photo_satisfied` (bool)
  - Truy vết: `notes`, `created_by`, `created_by_snapshot`, `created_at`, `updated_by`, `updated_at`, `edit_history`, `is_suspicious_edit`, `is_deleted`

#### E. Chi tiết Lỗi & Ảnh Minh chứng (dùng chung qua polymorphic `ref_type`/`ref_id`)
- `inspection_defects`: `id`, `ref_type` (`QC` | `CFA`), `ref_id`, `defect_code_id`, `severity` (`MINOR` | `MAJOR` | `CRITICAL`), `qty`, `note`, `recorded_at`, `work_hour_slot`
- `inspection_photos`: `id`, `ref_type` (`QC` | `CFA` | `CRITICAL`), `ref_id`, `inspection_defect_id` (nullable), `storage_key`, `watermarked_meta` (JSONB: `{timestamp, styleCode, workshop, line, qcName}`), `file_size_bytes`, `uploaded_at`

#### F. Claim Chất lượng & Cấu hình
- `quality_claims`: `id`, `claim_no`, `claim_year`, `po_number`, `style_code`, `customer_name`, `responsible_workshop_id`, `defect_summary`, `amount_usd`, `exchange_rate_vnd`, `amount_vnd`, `status` (`OPEN` | `INVESTIGATING` | `CAPA_PENDING` | `CLOSED`), `root_cause_4m1e`, `capa_action`, `due_date`, `closed_at`, `created_by`, `created_at`, `updated_by`, `updated_at`, `edit_history`
- `system_settings`: `key` (VD: `usd_to_vnd_rate`, `rft_target_default`, `repeat_defect_alert_count`), `value` (JSONB), `updated_by`, `updated_at`
- `smart_alerts`: `id`, `alert_type` (`RFT_DROP` | `REPEAT_DEFECT_3X` | `CFA_FAIL` | `SUSPICIOUS_EDIT`), `severity` (`WARNING` | `CRITICAL`), `workshop_id`, `line_id`, `stage_id`, `defect_code_id`, `message`, `is_resolved`, `resolved_by`, `created_at`
- `audit_logs`: `id`, `entity_type`, `entity_id`, `action` (`CREATE` | `UPDATE` | `SOFT_DELETE` | `LOGIN` | `EXPORT` | `APPROVE`), `actor_id`, `actor_name`, `actor_role`, `before_data` (JSONB), `after_data` (JSONB), `reason`, `ip_address`, `created_at`

---

## 4. Chuẩn Bảng AQL Áp dụng cho CFA (ISO 2859-1 / ANSI Z1.4 — Level II, Single Sampling Normal)

Logic `aql-calculator.ts` tính toán thuần hàm (pure function) + unit test 100%:
- **Critical defect:** Mặc định `Ac = 0 / Re = 1` (phát hiện 1 lỗi nghiêm trọng = FAIL ngay).
- **Loại đơn hàng `SPECIAL_DOUBLE` (Đặc biệt):** Nhân đôi số đôi rút kiểm (`sample_size = min(lot_size, base_sample_size * 2)`), đồng thời hiển thị rõ quy tắc `Ac/Re` đang áp dụng để khách hàng/CFA xác nhận.
- **Hình thức `FULL_100` (Kiểm 100%):** `sample_size = lot_size`.

| Cỡ lô (`lot_size`) | Code Letter | Mẫu chuẩn (`n`) | Major AQL 1.5 (`Ac/Re`) | Major AQL 2.5 (`Ac/Re`) | Minor AQL 4.0 (`Ac/Re`) |
|---|:---:|:---:|:---:|:---:|:---:|
| 2 – 8 | A | 2 (tối đa cỡ lô) | 0 / 1 | 0 / 1 | 0 / 1 |
| 9 – 15 | B | 3 | 0 / 1 | 0 / 1 | 0 / 1 |
| 16 – 25 | C | 5 | 0 / 1 | 0 / 1 | 0 / 1 |
| 26 – 50 | D | 8 | 0 / 1 | 0 / 1 | 1 / 2 |
| 51 – 90 | E | 13 | 0 / 1 | 1 / 2 | 1 / 2 |
| 91 – 150 | F | 20 | 0 / 1 | 1 / 2 | 2 / 3 |
| 151 – 280 | G | 32 | 1 / 2 | 2 / 3 | 3 / 4 |
| 281 – 500 | H | 50 | 2 / 3 | 3 / 4 | 5 / 6 |
| 501 – 1,200 | J | 80 | 3 / 4 | 5 / 6 | 7 / 8 |
| 1,201 – 3,200 | K | 125 | 5 / 6 | 7 / 8 | 10 / 11 |
| 3,201 – 10,000 | L | 200 | 7 / 8 | 10 / 11 | 14 / 15 |
| 10,001 – 35,000 | M | 315 | 10 / 11 | 14 / 15 | 21 / 22 |
| 35,001 – 150,000 | N | 500 | 14 / 15 | 21 / 22 | 21 / 22 |
| 150,001 – 500,000 | P | 800 | 21 / 22 | 21 / 22 | 21 / 22 |
| > 500,000 | Q | 1,250 | 21 / 22 | 21 / 22 | 21 / 22 |

> **Lưu ý:** Các ngưỡng có mũi tên `↓/↑` trong chuẩn gốc ISO 2859-1 sẽ được kiểm chứng từng ô bằng test case tự động khi cài đặt `aql-calculator.ts` (bảo đảm khớp bảng tra tiêu chuẩn quốc tế trước khi đưa vào vận hành).

---

## 5. Cấu trúc Thư mục Dự kiến

```text
d:\tbs_qc\
├── docs/
│   ├── PROJECT_OVERVIEW.md       # Hiến pháp dự án
│   ├── ARCHITECTURE.md           # Kiến trúc & Schema (tài liệu này)
│   ├── EXP_LOG.md                # Nhật ký lỗi & bài học tránh tái phạm
│   └── ACTIVITY_LOG.md           # Tiến độ & kết quả kiểm thử
├── prisma/
│   ├── schema.prisma             # Định nghĩa CSDL PostgreSQL
│   └── seed.ts                   # Seed dữ liệu mẫu Trung tâm Giày Mẫu
├── public/
│   ├── manifest.json             # PWA manifest
│   └── icons/                    # Icon ứng dụng
├── src/
│   ├── app/
│   │   ├── (public)/             # Welcome, Login
│   │   ├── (app)/                # Shell có RBAC Sidebar + Mobile Bottom Nav
│   │   │   ├── dashboard/        # Dashboard Điều hành + AI + Export
│   │   │   ├── rft-realtime/     # Bảng RFT Phân xưởng realtime
│   │   │   ├── qc-check/         # Mục 1: QC Kiểm tra
│   │   │   ├── cfa-audit/        # Mục 2: CFA Kiểm hàng (AQL)
│   │   │   ├── critical-points/  # Mục 3: Trọng điểm mã giày
│   │   │   ├── claims/           # Mục 4: Claim chất lượng
│   │   │   ├── records/          # Mục 5: Kho phiếu QC & CFA
│   │   │   ├── reports/          # Báo cáo tổng hợp Ngày/Tuần/Tháng
│   │   │   ├── cfa-analytics/    # Phân tích kiểm hàng CFA
│   │   │   ├── ai-copilot/       # AI Quality Copilot hỏi đáp tiếng Việt
│   │   │   └── admin/            # Tài khoản, Master Data, Audit Log
│   │   └── api/                  # Route Handlers REST + AI + Export + Sync
│   ├── components/               # UI components (charts, camera, qr, forms)
│   ├── lib/                      # aql-calculator, watermark, offline-db, gemini, rbac, audit
│   └── types/                    # Shared TypeScript interfaces & Zod schemas
└── tests/                        # Unit & Integration tests (Vitest / Playwright)
```

---

## 6. Luồng API Endpoints Chính

| Nhóm | Method & Path | Quyền | Mô tả |
|---|---|---|---|
| Auth | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` | Public / Auth | Đăng nhập, cấp HTTP-only cookie |
| Master | `GET/POST/PATCH /api/master/{workshops,lines,stages,defects}` | Auth / DIRECTOR | Cấu hình động cấu trúc xưởng mẫu |
| Dashboard | `GET /api/analytics/dashboard?...` | Auth | KPI + MoM + Line/Bar/Pareto/Hourly/Heatmap |
| RFT | `GET /api/analytics/rft-realtime?date=...` | Auth | Tổng hợp RFT realtime theo tổ/xưởng |
| QC | `GET/POST /api/inspections/qc`, `GET/PATCH /api/inspections/qc/[id]` | QC+ / Manager / Dir | CRUD + Audit diff + Smart Alert trigger |
| CFA | `GET/POST /api/inspections/cfa`, `GET/PATCH /api/inspections/cfa/[id]` | QC+ / Manager / Dir | Tra AQL + PASS/FAIL + bắt buộc ảnh nếu lỗi nặng/FAIL |
| Sync | `POST /api/sync/batch` | QC+ | Đồng bộ hàng đợi offline theo `client_uuid` (idempotent) |
| Photos | `POST /api/uploads/photo` (signed/stream), `GET /api/uploads/[key]` | Auth | Lưu ảnh watermark đã nén |
| Critical | `GET/POST/PATCH /api/critical-points`, `GET /api/critical-points/by-style/[code]` | Auth / Manager+ | Tự động nhắc điểm trọng yếu khi chọn mã giày |
| Claims | `GET/POST/PATCH /api/claims`, `GET/PATCH /api/settings/exchange-rate` | Manager+ / Dir | Quản lý Claim + quy đổi USD/VND |
| Alerts | `GET /api/alerts`, `PATCH /api/alerts/[id]/resolve` | Manager+ / Dir | Smart Alert (RFT tụt, lỗi lặp 3 lần) |
| AI | `POST /api/ai/analyze-dashboard`, `POST /api/ai/copilot` | Manager+ / Dir | Gemini API 4M1E JSON + Chat streaming |
| Export | `GET /api/export/excel`, `GET /api/export/pdf` | Auth (scoped) | Xuất `.xlsx` chuẩn bảng & PDF A4 |
| Admin | `GET/POST/PATCH /api/admin/users`, `GET /api/admin/audit-logs` | DIRECTOR (Manager đọc scoped) | Quản lý tài khoản & Audit Trail |

---

## 7. Luồng Xử lý Ảnh Camera & Watermark

1. QC mở nút **Chụp ảnh minh chứng** gắn với mã lỗi cụ thể trong phiếu QC hoặc CFA.
2. Ưu tiên `navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })` (fallback `<input type="file" accept="image/*" capture="environment">`).
3. Khi bấm chụp, vẽ frame lên `<canvas>` ẩn (resize cạnh dài tối đa `1280px`).
4. Vẽ dải footer bán trong suốt ở đáy ảnh chứa watermark sắc nét:
   - Dòng 1: `TBS QMS · [YYYY-MM-DD HH:mm:ss]`
   - Dòng 2: `Style: [MÃ GIÀY] · [SO/PO]`
   - Dòng 3: `[Phân xưởng] / [Tổ] · QC: [Họ tên]`
5. Nén sang JPEG/WebP (`quality: 0.72` → thường 180–400KB).
6. Nếu **Online**: upload ngay lên Object Storage và gắn `storage_key` vào lỗi. Nếu **Offline**: lưu Blob vào IndexedDB, đánh dấu badge `Chờ đồng bộ` và tự upload khi có mạng.

---

## 8. Luồng Gọi AI API (Gemini)

1. Client gửi **bộ lọc hiện tại** (từ ngày–đến ngày, phân xưởng, tổ, công đoạn, mã giày) lên `POST /api/ai/analyze-dashboard` (không gửi toàn bộ ảnh hay dữ liệu nhạy cảm cá nhân).
2. Backend truy vấn dữ liệu **đã tổng hợp (aggregated metrics)**: KPI, chênh lệch MoM, Top 10 mã lỗi, Heatmap Công đoạn × Khung giờ, danh sách CFA FAIL, ghi chú nổi bật.
3. Gửi prompt có **system instruction chuyên gia QMS ngành giày** + schema JSON bắt buộc (`structuredOutputs`) tới Gemini API:
   - `executiveSummary`: Tóm tắt điều hành ngắn gọn
   - `keyTrends`: Xu hướng lỗi nổi bật
   - `rootCause4M1E`: `{ man, machine, material, method, environment }`
   - `immediateActions`: Danh sách hành động khắc phục ưu tiên (ai làm, trong bao lâu, KPI kỳ vọng)
   - `riskAlerts`: Mã giày/công đoạn cần cảnh giác
4. Cache kết quả phân tích ngắn hạn theo `hash(filter + dataVersion)` để tiết kiệm chi phí token & tăng tốc độ khi xuất PDF.
