# BÁO CÁO TRÌNH BÀY BAN GIÁM ĐỐC
## HỆ THỐNG QUẢN LÝ CHẤT LƯỢNG (QMS) — TBS GROUP
### Đơn vị áp dụng: **Trụ sở chính — Trung tâm Giày Mẫu** (5A Đường Đỗ Mười, Phường Dĩ An, Thành phố Hồ Chí Minh)

> **Ngày báo cáo:** `19/12/2026`  
> **Phiên bản hệ thống:** `v1.1` (Bản Demo hoạt động đầy đủ — Sẵn sàng triển khai Vercel + Supabase + Gemini AI)  
> **Địa chỉ chạy Demo nội bộ:** `http://localhost:3000` (hoặc mạng LAN cùng Wi-Fi: `http://192.168.5.1:3000`)

---

## 1. Tóm tắt Điều hành (Executive Summary)

Hệ thống **QMS — Trung tâm Giày Mẫu** được thiết kế **chuyên biệt cho vai trò Trụ sở chính (HQ)**, **tuyệt đối không rập khuôn mô hình quản lý của các chi nhánh/nhà máy sản xuất đại trà** như **Lefaso, Kiên Giang 1, Kiên Giang 2, Long Xuyên, Mỹ Phong,...**

- **Mục tiêu cốt lõi:** Số hóa toàn trình kiểm soát chất lượng giày mẫu từ **Cắt → May/Mũ → Ép/Đế → Gò/Lắp ráp → Hoàn thiện & CFA**, chặn lỗi ngay từ giai đoạn phát triển mẫu (Proto / SMS / Fit / Confirm / PP) **trước khi chuyển giao kỹ thuật xuống các chi nhánh sản xuất đại trà**.
- **Trạng thái hiện tại:** Đã hoàn thiện bản **Full-Stack Demo** tương thích mọi kích thước màn hình (từ điện thoại/tablet ngoài xưởng đến laptop và **màn hình 24-inch `1920×1080`** tại văn phòng), đã qua kiểm thử build sạch (`34/34` routes), unit test bảng chuẩn **AQL ISO 2859-1**, và kiểm thử giao diện trực tiếp.

---

## 2. Điểm Khác biệt Cốt lõi: Trung tâm Giày Mẫu (Trụ sở chính) vs. Chi nhánh Xưởng Đại trà

| Tiêu chí | Chi nhánh Xưởng Đại trà *(Lefaso, Kiên Giang 1, Kiên Giang 2, Long Xuyên, Mỹ Phong,...)* | **Trụ sở chính — Trung tâm Giày Mẫu (5A Xuyên Á)** |
|---|---|---|
| **Vai trò trong chuỗi TBS** | Sản xuất hàng loạt theo đơn hàng P/O số lượng lớn | Nghiên cứu, phát triển mẫu chuẩn, duyệt kỹ thuật & làm mẫu cho khách hàng quốc tế |
| **Quy mô chuyền / tổ** | Hàng chục chuyền ép, cắt, may, gò quy mô lớn | **Ít và tinh gọn** (5 khu, 11 tổ mẫu, cho phép thêm/bớt động trên `/admin`) |
| **Tần suất đổi mã giày** | Chạy ổn định 1 mã trong nhiều ngày/tuần | **Thay đổi liên tục mỗi ngày**, nhiều vòng mẫu (`Proto`, `SMS`, `Fit`, `Confirm`, `PP`) |
| **Yêu cầu chất lượng & truy vết** | Kiểm soát sản lượng & tỉ lệ đạt hàng loạt | **Độ chính xác cực cao**, truy vết đến từng đôi, từng công đoạn, ảnh minh chứng có đóng dấu, từng nhân sự QC |
| **Trọng tâm quản trị** | Năng suất chuyền & ổn định đại trà | **Ngăn ngừa lỗi từ gốc (Trọng điểm mã giày)** để không mang lỗi mẫu xuống các chi nhánh xưởng |

> Hệ thống vẫn giữ **khả năng tham chiếu chuẩn nghiệp vụ chung** (như bảng AQL ISO 2859-1 / ANSI Z1.4, quy trình CFA, Claim USD/VND) và **cơ chế Master Data động** để sau này nếu Ban Giám đốc muốn đối chiếu KPI hoặc nhân rộng sang các chi nhánh (Lefaso, Kiên Giang 1 & 2, Long Xuyên, Mỹ Phong) vẫn kết nối thống nhất được trên cùng nền tảng.

---

## 3. Giá trị Nổi bật của Hệ thống (Chuẩn Enterprise Ngành Giày)

### 3.1. Điều hành & Giám sát Thời gian thực (Phần I)
- **Dashboard Điều hành (`/dashboard`):** Bộ lọc đa chiều (Thời gian, Khu vực, Tổ, Công đoạn, Mã giày), **5 thẻ KPI kèm so sánh kỳ trước (MoM)**, **6 biểu đồ ECharts chuyên sâu**:
  1. Xu hướng tỉ lệ lỗi theo thời gian
  2. Pareto (80/20) — Top mã lỗi + đường % tích lũy
  3. Lỗi tập trung theo Phân xưởng (5 khu xưởng mẫu)
  4. Top 10 công đoạn phát sinh lỗi
  5. Tỉ lệ lỗi theo khung giờ làm việc
  6. **Bản đồ nhiệt (Heatmap): Công đoạn × Khung giờ** phát hiện điểm nóng theo ca
- **RFT Phân xưởng Realtime (`/rft-realtime`):** Tự động đồng bộ mỗi 15 giây cho 11 tổ mẫu, cảnh báo màu sắc trực quan (**Đạt chuẩn / Cần chú ý / Báo động**).
- **AI Phân tích tự động 4M1E:** Tự động tóm tắt xu hướng, phân tích nguyên nhân gốc rễ theo **Man – Machine – Material – Method – Environment**, đề xuất hành động khắc phục tức thì (sẵn sàng gắn Google Gemini API).
- **Xuất báo cáo gọn gàng:** 1 nút duy nhất chọn **Xuất Excel (`.xlsx`)** có tổng hợp + Pareto + chi tiết phiếu, hoặc **In / Xuất PDF chuẩn A4**.

### 3.2. Nghiệp vụ Kiểm lỗi & Checklist Chuyên biệt (Phần II)
- **QC Kiểm tra In-line / End-line (`/qc-check`):** Tối ưu chạm nhanh trên Tablet/Mobile (`≥ 44px`), đếm lỗi 1 chạm theo nhóm lỗi chuẩn ngành giày xuất khẩu (Critical / Major / Minor), **tự bật cảnh báo nhắc Trọng điểm mã giày** ngay khi chọn Style.
- **Camera trực tiếp + Tự động nén & đóng dấu Watermark:** Gắn trực tiếp lên ảnh các thông tin: **Ngày giờ, Mã giày, SO/P/O, Phân xưởng/Tổ, Tên QC, Mã lỗi** — đảm bảo bằng chứng xác thực.
- **CFA Kiểm hàng chuẩn AQL (`/cfa-audit`):** Tự động tra bảng **ISO 2859-1 / ANSI Z1.4 Level II**, hỗ trợ **Kiểm mẫu AQL** / **Kiểm 100%** và **Đơn đặc biệt (tự động nhân đôi số đôi rút kiểm)**; tự kết luận **PASS / FAIL**; **bắt buộc chụp ảnh minh chứng** khi có lỗi Nặng/Nghiêm trọng hoặc `FAIL`.
- **Trọng điểm Mã giày (`/critical-points`):** Quản lý tập trung các lưu ý kỹ thuật & phương pháp kiểm chuẩn theo từng Style / vòng mẫu / công đoạn.
- **Claim Chất lượng (`/claims`):** Lọc theo Năm, tìm nhanh theo `Claim No / P/O / Style / Khách hàng / Bộ phận`, ô cấu hình **Tỷ giá VND/USD động** tự quy đổi & tổng hợp chi phí thiệt hại, theo dõi trạng thái xử lý & **CAPA**.
- **Kho phiếu tập trung (`/records`):** Tra cứu đa tiêu chí, phóng to ảnh minh chứng watermark, in phiếu và xem toàn bộ lịch sử chỉnh sửa (**Audit Trail**).

### 3.3. Phân tích Chuyên sâu & Tính năng World-Class (Phần III & IV)
- **Báo cáo Tổng hợp (`/reports`):** Báo cáo chuẩn Ngày / Tuần / Tháng, xuất Excel / PDF A4.
- **Phân tích Kiểm hàng CFA (`/cfa-analytics`):** Thống kê tỉ lệ PASS/FAIL theo Khách hàng, Mã giày, P/O và top lỗi gây rớt lô.
- **AI Quality Copilot (`/ai-copilot`):** Sếp đặt câu hỏi trực tiếp bằng tiếng Việt về dữ liệu xưởng (VD: *"Top lỗi Pareto nào cao nhất?"*, *"Khung giờ nào phát sinh lỗi nhiều?"*, *"Tình hình CFA FAIL và Claim?"*).
- **Bảo mật RBAC & Chống gian lận QC (`/admin`):**
  - 3 vai trò phân quyền thực thi tại Backend: **QC**, **Trưởng xưởng**, **Giám đốc (Executive Read-only + Giám sát/Phê duyệt)**.
  - Mọi thao tác tạo/sửa đều ghi **`created_by`, `updated_by`, `edit_history` (before/after)** và **lý do sửa**.
  - **Cảnh báo thông minh (Smart Alerts):** Tự báo động khi RFT tụt ngưỡng, **lỗi lặp lại ≥ 3 lần liên tiếp**, có lô **CFA FAIL**, hoặc **sửa phiếu giảm lỗi / sửa sau ca bất thường (`is_suspicious_edit`)**.
- **PWA Offline & Quét mã QR/Barcode:** Ghi nhận phiếu + ảnh ngay cả khi Wi-Fi góc xưởng yếu (lưu `IndexedDB`, tự đồng bộ khi có mạng, chống trùng lặp `client_uuid`), quét QR nhập nhanh SO / Mã giày.

---

## 4. Tương thích Thiết bị & Kiến trúc Triển khai

- **Đa màn hình (Đã kiểm thử thực tế):**
  - **Màn hình 24-inch (`1920×1080`):** Mở rộng toàn khung (`max-w-[1860px]`), sidebar `288px`, 5 KPI nằm gọn 1 hàng, 5 thẻ khu xưởng mẫu nằm gọn 1 hàng, 6 biểu đồ sắc nét không tràn ngang.
  - **Laptop (`1366×768`):** Cân đối, không tràn ngang, 5 KPI trên 1 hàng.
  - **Tablet / Điện thoại QC (`390×844`):** Tự ẩn sidebar desktop, chuyển sang menu drawer + thanh điều hướng đáy + nút chạm lớn `≥ 44px`.
- **Hạ tầng triển khai đã chốt:**
  - **Frontend & API:** **Vercel** (HTTPS tự động để chạy mượt Camera, QR & PWA).
  - **CSDL & Lưu trữ ảnh:** **Supabase** (PostgreSQL 16 + RLS + Bucket private `qms-evidence`).
  - **AI:** **Google Gemini API** (gọi bảo mật phía Server, hiện đã có bộ phân tích thống kê nội bộ chạy sẵn khi chưa gắn key).

---

## 5. Kịch bản Demo 5–7 Phút Trình bày với Sếp

1. **Welcome (`/`) → Đăng nhập Giám đốc (`giamdoc@tbsgroup.vn` / `Tbs@2026`):** Nhấn mạnh đây là bản thiết kế riêng cho **Trung tâm Giày Mẫu** (5 khu tinh gọn: Cắt, May/Mũ, Ép/Đế, Gò/Lắp ráp, Hoàn thiện).
2. **Dashboard Điều hành (`/dashboard`):** Xem 5 KPI + MoM, thử lọc theo Khu vực / Mã giày, chỉ vào **Pareto 80/20** & **Heatmap Công đoạn × Khung giờ**, bấm **AI Phân tích 4M1E** và mở menu **Xuất báo cáo**.
3. **RFT Phân xưởng (`/rft-realtime`):** Xem bảng 11 tổ mẫu tự cập nhật màu sắc trạng thái.
4. **QC Kiểm tra (`/qc-check`):** Chọn `TBS-RUN-2601` để Sếp thấy tính năng **nhắc tự động 2 điểm trọng yếu mã giày**, nút **Quét QR** và **Camera đóng dấu watermark**.
5. **CFA Kiểm hàng (`/cfa-audit`):** Nhập cỡ lô `500` → hiện `Code Letter H / 50 đôi`; đổi **Loại đơn hàng** sang **Đặc biệt** → tự động nhân đôi lên **`100 đôi`**.
6. **Claim chất lượng (`/claims`):** Đổi thử ô **Tỷ giá (VND/USD)** → toàn bộ cột thiệt hại VND và tổng tiền tự động quy đổi lại ngay lập tức.
7. **Quản trị & Truy vết (`/admin`):** Mở tab **Tài khoản & Hiệu suất QC** (xem cờ cảnh báo sửa phiếu bất thường), tab **Audit Log** và tab **Cấu hình Xưởng động** (5 khu nằm ngang sắc nét trên màn 24-inch).

---

## 6. Kết quả Kiểm thử Kỹ thuật

| Hạng mục kiểm thử | Kết quả |
|---|---|
| Unit Test bảng chuẩn AQL ISO 2859-1 / ANSI Z1.4 (`npm test`) | **PASS** (`4/4` tests) |
| Kiểm tra kiểu dữ liệu TypeScript Strict (`npm run typecheck`) | **PASS** (`0` lỗi) |
| Build Production Next.js 15 (`npm run build`) | **PASS** (`34/34` routes) |
| Kiểm thử trực quan 8/8 luồng nghiệp vụ chính | **PASS** (`0` console error, `0` lỗi API 4xx/5xx) |
| Kiểm thử Responsive (`1920×1080`, `1366×768`, `390×844`) | **PASS** (`hScrollDeltaX = 0` trên cả 3 kích thước) |

---

## 7. Đề xuất Xin Ý kiến Ban Giám đốc (Sau buổi Demo)

1. **Chốt danh mục Master Data thực tế của Trung tâm Giày Mẫu:**
   - Danh sách chính thức các **Tổ mẫu** và **Công đoạn** đang vận hành tại 5A Xuyên Á.
   - Bộ **Mã lỗi chuẩn** (Critical / Major / Minor) theo yêu cầu khách hàng trọng điểm hiện tại (hoặc bổ sung từ biểu mẫu cũ nếu có).
   - Ngưỡng **RFT mục tiêu / cảnh báo** riêng cho từng khu vực (hiện đang đặt mặc định `94%–97%`).
2. **Phê duyệt chính sách kiểm soát dữ liệu:**
   - Thời gian cho phép QC tự sửa phiếu (hiện gắn cờ bất thường nếu sửa sau `> 2 giờ` hoặc giảm số đôi lỗi).
   - Bắt buộc chụp ảnh minh chứng với lỗi Nặng/Nghiêm trọng & lô `FAIL` (đã kích hoạt ở CFA).
3. **Phê duyệt triển khai Production (Giai đoạn Go-Live):**
   - Cấp project **Supabase** + **Vercel** + **Gemini API Key** công ty để chuyển từ dữ liệu Demo sang chạy thật (nâng cấp `next` lên bản vá `CVE-2025-66478` trước khi mở public).
   - *(Định hướng mở rộng Giai đoạn 2)*: Đồng bộ quy chuẩn & liên thông dữ liệu mẫu từ Trụ sở chính xuống các chi nhánh xưởng (**Lefaso, Kiên Giang 1, Kiên Giang 2, Long Xuyên, Mỹ Phong,...**).
