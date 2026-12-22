# TỔNG QUAN & HIẾN PHÁP DỰ ÁN (PROJECT OVERVIEW & CONSTITUTION)

> **Hệ thống Quản lý Chất lượng (QA / QMS) — TBS Group**  
> **Đơn vị áp dụng:** **Trụ sở chính — Trung tâm Giày Mẫu** (`5A Đường Đỗ Mười, Phường Dĩ An, Thành phố Hồ Chí Minh`)  
> **Chủ trì phát triển:** **Kĩ sư Ngô Kim Thành** (Quản lý Hệ thống / Admin — Kĩ sư Trí tuệ Nhân tạo)  
> **Chỉ đạo chuyên môn:** **Bà Nguyễn Thị Tâm** — Phó Giám đốc Quản lý Chất lượng (PGĐ QLCL WWW)  
> **Phiên bản tài liệu:** `v2.3.0` (Chốt rà soát cuối trước khi gắn Supabase — 2 Phòng LAB Mẫu, 141 mã lỗi, phân tách đúng người/đúng việc)  
> **Ngày cập nhật:** `2026-12-21`

---

## 1. Định hướng Cốt lõi (Pivot v2.0 — Bắt buộc tuân thủ)

1. **TBS Trụ sở chính — Trung tâm Giày Mẫu (KHÔNG phải nhà máy/chi nhánh đại trà như Lefaso, Kiên Giang 1, Kiên Giang 2, Long Xuyên, Mỹ Phong,...):**
   - Chúng ta **KHÔNG vận hành theo kiểu QC nhặt từng lỗi trên hàng chục chuyền sản xuất đại trà**.
   - Chúng ta là **Bộ phận QA (Đảm bảo Chất lượng)** kiểm soát chất lượng tổng thể theo **KPI chuỗi**, **báo cáo ca/tuần/tháng/năm**, **lũy kế lỗi**, **CAP (Corrective Action Plan)**, **Tái chế (Rework/Block Rate)**, **CFA Kiểm hàng AQL**, **6 Sigma (DPMO / Sigma Level / RTY / p-Chart)**, và **2 phòng LAB Testing đang vận hành**.
2. **Cơ cấu Phân xưởng / Tổ tinh gọn thực tế tại Trung tâm Giày Mẫu (6 Khâu):**
   - **Đầu vào (`INPUT`)**: Vật tư & Phụ liệu may (`V01`–`V20`), Giày CFM (`E01`–`E09`). Phụ trách: **Trần Thanh Oai** (Vật tư), **Vũ Thị Điệp** (Stock: Chặt / In / Ép / Thêu), **Hà Thị Hiền** (Giày CFM).
   - **Cắt (`CUT`)**: Chặt, lạng & cán dán (`C01`–`C20`). Phụ trách: **Vũ Thị Điệp**.
   - **In / Ép (`PRINT`)**: **1 tổ In-Ép** (`I01`–`I21`). Phụ trách: **Vũ Thị Điệp**.
   - **May (`STITCH`)**: **3 tổ May** (Tổ May Mẫu 1, Tổ May Mẫu 2, Tổ May Mẫu 3) (`M01`–`M29`). Phụ trách: **Trần Thị Kim Thoa**.
   - **Đế (`SOLE`)**: Đế & Bonding (`D01`–`D16`).
   - **Gò (`LAST`)**: **1 tổ Gò** (Tổ Gò Mẫu 1) (`G01`–`G26`). Phụ trách: **Trần Thị Kim Thoa** *(kiêm nhiệm **CFA Kiểm hàng AQL** & ghi nhận **Tái chế**)*.
3. **Quản lý 2 Phòng LAB Testing đang vận hành (đã ngưng T2 Công nghệ & T3–T4 Sản xuất):**
   - **Lab Mẫu 3.1 Testing** (`LAB_31`) — Kiểm nghiệm vật tư, Slip Test, Compounds 3.1 & tab Đế nhập kho 3.4
   - **Lab Mẫu 3.2 Testing** (`LAB_32`) — Kiểm nghiệm thành phẩm giày mẫu, Bonding & Prop 65 (Cd/Pb)
   - Trưởng phòng LAB: **Lê Trường Vũ** (TP LAB Test WWW) cùng 7 nhân sự LAB/Safety (Tân, Hải, Hằng, Long, Uyên, Hiệu, Hà).

---

## 2. KPI Chất lượng Chuẩn (Nguồn: `CÓ ĐẦY ĐỦ MÃ LỖI VÀ KPI LỖI.xlsx`)

| Nhóm chỉ số | Phân xưởng / Hạng mục | KPI Target | Ghi chú |
|---|---|:---:|---|
| **Tỷ lệ lỗi trên chuyền** | Đầu vào / Cắt (Chặt) / In-Ép / Đế | **`≤ 2.0%`** | RFT `≥ 98.0%` |
| **Tỷ lệ lỗi trên chuyền** | May (3 tổ) / Gò (1 tổ) | **`≤ 5.0%`** | RFT `≥ 95.0%` |
| **B/R (Block Rate — Tái chế)** | May + Đầu vào / Gò | **`≤ 2.0%`** | Phòng kiểm hàng; mục tiêu kiểm khách `≤ 5%` |
| **OV (Hài lòng khách hàng)** | Toàn trung tâm | **`≥ 4.5★`** | Hiện trạng mẫu `4.52★` |
| **NO NQC** | Thu hồi hàng kém chất lượng | **`0`** | Không phát sinh NQC |
| **AUDIT Ratings** | HRP / DPR / Quality Grid / Env / LAB / Kho | `B / A / B / C / GREEN / B` | Thang màu: `A >85%`, `B 65–85%`, `C 50–65%`, `D/E <50%` |
| **Phân tích 6 Sigma** | Toàn trung tâm & từng khâu | Theo dõi **DPMO, Sigma Level (σ), RTY, Control Limits (UCL/CL/LCL)** | Gắn trực tiếp với DMAIC & CAP |

---

## 3. Phân quyền 4 Vai trò (RBAC) — Cấp phát Thực tế

| Vai trò | Nhân sự tiêu biểu | Phạm vi quyền hạn |
|---|---|---|
| **`ADMIN`** (Cao nhất) | **Ngô Kim Thành** (Quản lý Hệ thống) | **Toàn quyền cao nhất**: Quản lý tài khoản, KPI, Master Data, **xem Audit Log của TẤT CẢ người dùng kể cả Phó Giám đốc (`DIRECTOR`)**, toàn bộ module QA/LAB/CAP/Tái chế/Claim/6 Sigma/AI. |
| **`DIRECTOR`** (PGĐ QLCL) | **Nguyễn Thị Tâm** (PGĐ QLCL WWW) | Xem & phê duyệt toàn bộ nghiệp vụ: Dashboard (Tuần/Tháng/Năm), QA, LAB, CAP, Tái chế, CFA, Claim, 6 Sigma, Báo cáo, AI Copilot. **Ảnh đại diện tách nền trắng** hiển thị khi đăng nhập. *(Không xem Audit Log cấp Admin hệ thống.)* |
| **`CLAIMS_MANAGER`** | **Trần Hoài Bảo** (TP HTQLCL) | **CHỈ cấp quyền phân hệ Claim khách hàng (`/claims`)** — không truy cập các module khác, không xem Admin / Audit Log. |
| **`QA` / `QA_LAB`** (Nhân viên) | Điệp, Hiền, Oai, Thoa (QA); Vũ, Tân, Hải, Hằng, Long, Uyên, Hiệu, Hà (LAB) | **Chỉ làm báo cáo** đúng mảng được phân công (mobile camera + allow camera + watermark → đẩy dữ liệu realtime lên Dashboard). **Thoa** có thêm quyền **CFA Kiểm hàng AQL**. **Không** truy cập Admin/Audit Log/Cấu hình KPI. |

---

## 4. Nguồn Dữ liệu Chuẩn đã Tích hợp

1. `danh sách tài khoản cấp phát.txt` — 15 tài khoản thật (đã cập nhật đầy đủ email, mã NV, quyền).
2. `CÁC LỖI VÀ MÃ LỖI MỚI NHẤT.xlsx` — Danh mục mã lỗi `V01–V17`, `C01–C13`, `I01–I18`, `M01–M21`, `G01–G22` và 6 khung giờ chuẩn (`06:30-07:30` đến `16:30-17:30 Tăng ca`).
3. `CÓ ĐẦY ĐỦ MÃ LỖI VÀ KPI LỖI.xlsx` — Bảng KPI chuẩn, mã lỗi & cấp độ màu (`Đỏ=Critical`, `Vàng=Major`, `Xanh=Minor`), lũy kế Tuần/Tháng/Năm (`Tháng`), `BONDING REPORT`, `Tái chế tháng`, `CAP WWW`, mã lỗi `D01–D12`.
4. `QUY TRÌNH TỔNG QUAN HTQLCL.xlsx` — Sơ đồ quy trình QA tổng quan từ Nhận kế hoạch → Kiểm đầu vào/Swatch → Cắt/In-Ép/May/Đế/Gò → AQL/Khách kiểm → Nhập kho/Tái chế.
5. `CÁC LỖI VÀ MÃ LỖI CHỈ THAM KHẢO.xlsx` — Tham khảo cấu trúc báo cáo Đầu vào, Bonding, Audit DPR, Kiểm hàng.

---

## 5. Quy tắc Bất di bất dịch
- **Avatar & Nhận diện:** Cô **Nguyễn Thị Tâm** (PGĐ QLCL) dùng ảnh chân dung nền trắng sạch (`/images/deputy-director-white.png`); **Ngô Kim Thành** (Admin) dùng `/images/welcome-profile.png`; Logo chính thức TBS Group (`/images/tbs-logo.png`).
- **Audit Trail bất biến:** Mọi thao tác đều lưu `created_by`, `created_at`, `updated_by`, `updated_at`, `edit_history`. **Admin xem được log của tất cả mọi người kể cả Giám đốc.**
- **Mobile Camera & Offline-resilient:** Đảm bảo luồng QA mở web trên điện thoại → cấp quyền **Allow Camera** (hoặc fallback camera gốc của máy trên HTTP LAN) → nén ảnh + đóng dấu watermark → đồng bộ thẳng lên Dashboard của sếp.
- **Đa màn hình:** Tương thích từ điện thoại (`390×844`), laptop (`1366×768`) đến màn hình 24-inch (`1920×1080`).
