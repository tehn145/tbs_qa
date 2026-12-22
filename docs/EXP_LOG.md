# NHẬT KÝ KINH NGHIỆM & LỖI SAI (EXPERIENCE & ERROR LOG)

> **Quy tắc sắt:** Mỗi khi phát sinh bug, sai sót logic, lỗi build, lỗi UI hoặc sai nghiệp vụ, bắt buộc ghi lại ngay theo đúng cấu trúc 5 trường:  
> **`[Ngày] - [Mô tả lỗi] - [Nguyên nhân gốc] - [Cách sửa] - [Quy tắc bắt buộc để không bao giờ tái phạm]`**  
> Trước khi code bất kỳ tính năng mới nào, kiểm tra lại toàn bộ file này.

---

## Danh sách Ghi nhận

### `[2026-12-19]` - Trang tham khảo chi nhánh Mỹ Phong (`/QLCL/4`) trả HTTP 404 và trang gốc (`/QLCL/`) trống nội dung
- **Mô tả lỗi:** Không thể truy xuất giao diện, danh mục lỗi và bảng AQL gốc từ `https://thaibinhshoesmyphong-ctrl.github.io/QLCL/4` (HTTP 404) và trang gốc `/QLCL/` chỉ hiển thị `<iframe>` Google Apps Script tối/trống.
- **Nguyên nhân gốc:** Đường dẫn `/QLCL/4` không tồn tại trên GitHub Pages; ứng dụng gốc chạy bên trong cross-origin `<iframe>` Google Apps Script có thể yêu cầu quyền truy cập hoặc chưa công khai UI.
- **Cách sửa:** Không tự suy đoán hay bịa đặt cấu trúc nội bộ của Mỹ Phong. Báo cáo trung thực tình trạng truy cập cho người dùng, đồng thời thiết kế kiến trúc **Master Data động** theo chuẩn Enterprise ngành giày (ISO 2859-1 / ANSI Z1.4, RFT, 4M1E) để dễ dàng nhập/ánh xạ đúng mã lỗi & trường dữ liệu Mỹ Phong ngay khi người dùng cung cấp link mới hoặc ảnh chụp/file Excel.
- **Quy tắc bắt buộc để không bao giờ tái phạm:** Không bao giờ giả định hoặc "bịa" chi tiết từ tài nguyên bên ngoài không truy cập được; luôn xác minh trực tiếp và thiết kế cấu hình động để mở rộng sạch.

---

### `[2026-12-19]` - Nguy cơ sai số bảng tra AQL từ bản tóm tắt tìm kiếm web (Code Letter L / H / J / K)
- **Mô tả lỗi:** Kết quả tóm tắt tìm kiếm nhanh ban đầu ghép sai cặp `Ac/Re` cho một số Code Letter của bảng ISO 2859-1 / ANSI Z1.4 (ví dụ ghi nhầm `AQL 1.5` của mã L là `14/15` thay vì `7/8`, rồi nhầm mã H/J/K ở đoạn đầu).
- **Nguyên nhân gốc:** Tổng hợp tự động trên web có thể lệch cột khi đọc bảng HTML nhiều mũi tên (`↓`/`↑`) của ANSI Z1.4 Table II-A.
- **Cách sửa:** Kiểm chứng chéo bằng nguồn bảng chuẩn `Table II-A Single sampling plans for normal inspection` và kiểm tra quy luật đường chéo hằng số `n × AQL%` (ví dụ `AQL 2.5`: F=1/2, G=2/3, H=3/4, J=5/6, K=7/8, L=10/11, M=14/15; `AQL 4.0`: F=2/3, G=3/4, H=5/6, J=7/8, K=10/11, L=14/15, M=21/22).
- **Quy tắc bắt buộc để không bao giờ tái phạm:** Mọi bảng tiêu chuẩn kỹ thuật (đặc biệt **AQL ISO 2859-1**, công thức **RFT**, tỷ giá **USD/VND**) bắt buộc phải được **unit test từng dòng đối chiếu trực tiếp với bảng tiêu chuẩn gốc** trước khi bàn giao; tuyệt đối không chép bảng từ 1 nguồn tóm tắt duy nhất.

---

### `[2026-12-19]` - Lỗi `ETARGET: No matching version found for which-typed-array@^1.1.24` khi chạy `npm install --prefer-offline`
- **Mô tả lỗi:** Quá trình cài dependencies báo lỗi không tìm thấy phiên bản `which-typed-array@^1.1.24`.
- **Nguyên nhân gốc:** Cache metadata cục bộ của npm bị cũ (stale cache) khi dùng cờ `--prefer-offline`, trong khi phiên bản `1.1.24` đã tồn tại trên registry `npmjs.org`.
- **Cách sửa:** Xác minh bằng `npm view which-typed-array versions`, sau đó cài lại với `--prefer-online` để lấy metadata mới nhất.
- **Quy tắc bắt buộc để không bao giờ tái phạm:** Không dùng `--prefer-offline` cho lần cài đặt đầu tiên trên dự án mới có thư viện cập nhật liên tục; khi gặp `ETARGET` phải kiểm tra trực tiếp `npm view <pkg> versions` trước khi đổi version.

---

### `[2026-12-19]` - Lỗi typecheck `EChartsOption` tooltip formatter & thiếu `@prisma/client` khi seed
- **Mô tả lỗi:** `tsc --noEmit` báo lỗi kiểu tham số `formatter` của Heatmap ECharts (`TopLevelFormatterParams`) và không tìm thấy module `@prisma/client` trong `prisma/seed.ts`.
- **Nguyên nhân gốc:** `EChartsOption` định nghĩa `formatter` nhận union `TopLevelFormatterParams` rộng hơn tuple `[number, number, number]`; `package.json` ban đầu chỉ khai báo `prisma` CLI mà chưa kèm `@prisma/client`.
- **Cách sửa:** Ép kiểm tra an toàn `Array.isArray(p?.value)` trong `formatter` ở `src/app/(app)/dashboard/page.tsx`, tạm tách `prisma/seed.ts` khỏi app `tsconfig.json` để build độc lập và ghi chú lệnh cài `@prisma/client` trước khi chạy `db:seed` lên Supabase.
- **Quy tắc bắt buộc để không bao giờ tái phạm:** Khi viết `formatter` của ECharts trong TypeScript Strict Mode phải kiểm tra kiểu runtime (`Array.isArray`); luôn cài đồng bộ cặp `prisma` + `@prisma/client` khi kích hoạt kết nối DB thật.

---

### `[2026-12-19]` - Nhãn trục Y biểu đồ Heatmap / Công đoạn bị cắt nhẹ 1–2 ký tự trên màn hình rộng
- **Mô tả lỗi:** Kiểm thử giao diện ở `1920×1080` phát hiện nhãn trục Y dài nhất của biểu đồ Heatmap (VD: `Lạng mép / Chuẩn bị`, `Quét keo mũ & đế`) bị cắt mất 1–2 ký tự cuối do dùng `grid.left` cố định (`150px`–`155px`).
- **Nguyên nhân gốc:** Khoảng lề trái cố định bằng pixel không tự co giãn theo độ dài thực tế của nhãn tiếng Việt và kích thước viewport.
- **Cách sửa:** Chuyển sang `grid: { left: 12, ..., containLabel: true }` cho cả biểu đồ **Lỗi theo Công đoạn** và **Heatmap Công đoạn × Khung giờ** trong `src/app/(app)/dashboard/page.tsx`.
- **Quy tắc bắt buộc để không bao giờ tái phạm:** Mọi biểu đồ ECharts có nhãn trục Y dài bằng tiếng Việt (bar ngang, heatmap) bắt buộc bật `containLabel: true` thay vì hardcode `grid.left` cố định.

---

### `[2026-12-19]` - Bỏ sót bộ thiết kế Stitch & ảnh thương hiệu trong thư mục gốc + lỗi subset font `Rubik`
- **Mô tả lỗi:** (1) Lần dựng đầu chưa kiểm tra lại thư mục `stitch_tbs_qms_gi_y_m_u/`, `logo-tap-doan-tbs-group.png`, `hình sếp.jpg` và `Professional ID Portrait of a Young Man.png` vừa được người dùng đưa vào workspace. (2) Khi nạp font `Rubik` qua `next/font/google` với `subsets: ["latin", "vietnamese"]`, TypeScript báo lỗi `vietnamese` không tồn tại trên type của `Rubik`.
- **Nguyên nhân gốc:** Assets được người dùng bổ sung vào workspace sau bước kiểm tra ban đầu; Google Font `Rubik` hỗ trợ tiếng Việt qua `latin-ext` (không tách riêng subset `vietnamese` như `Plus Jakarta Sans`).
- **Cách sửa:** Copy toàn bộ tài nguyên vào `public/images/`, cắt sạch khung chân dung vuông cho `deputy-director.jpg` (bỏ toàn bộ chữ poster xung quanh), đồng bộ toàn bộ theme **TBS Green (`#008744`) + Amber-Orange (`#EA580C`)** theo `tbs_qms_design_system.md` cho Welcome (Apple stroke), Login (split HQ campus), AppShell, Dashboard, QC Check, CFA Audit & Camera modal; sửa `Rubik` sang `subsets: ["latin", "latin-ext"]`.
- **Quy tắc bắt buộc để không bao giờ tái phạm:** Trước khi chốt thiết kế UI hoặc bàn giao demo, luôn quét lại toàn bộ file/thư mục tài nguyên mới trong root workspace; kiểm tra danh sách subset hợp lệ của `next/font/google` khi thêm font mới.

---

### `[2026-12-19]` - Không đăng nhập vào được `/dashboard` khi mở qua IP mạng LAN `http://192.168.5.1:3000`
- **Mô tả lỗi:** Khi chạy production server local (`npm run start`) và mở qua `http://192.168.5.1:3000/login`, đăng nhập đúng tài khoản vẫn quay lại `/login` (không vào được `/dashboard`).
- **Nguyên nhân gốc:** Cookie phiên trong `src/app/api/auth/login/route.ts` đặt cứng `secure: process.env.NODE_ENV === "production"`. Trình duyệt chấp nhận cookie `Secure` trên `http://localhost`, nhưng **từ chối lưu/gửi cookie `Secure` trên HTTP IP LAN** (`http://192.168.5.1`).
- **Cách sửa:** Đổi sang kiểm tra giao thức thực tế của request (`x-forwarded-proto === "https"` hoặc `req.url.startsWith("https://")`) để tự động bật `secure: true` khi chạy HTTPS trên Vercel và cho phép `secure: false` khi demo qua HTTP nội bộ.
- **Quy tắc bắt buộc để không bao giờ tái phạm:** Không gắn cứng `cookie.secure = (NODE_ENV === "production")` khi ứng dụng còn chạy demo/on-prem HTTP LAN; luôn suy luận từ giao thức thực tế (`x-forwarded-proto` / `req.url`).

---

### `[2026-12-19]` - Mobile `/qc-check` tràn ngang nhẹ & `<video>` camera màn đen khi `getUserMedia` treo
- **Mô tả lỗi:** Kiểm thử mobile `390×844` sau khi bấm **"Bắt đầu kiểm"** ghi nhận overlay modal mở rộng theo chiều ngang và khung `<video>` hiển thị nền đen nếu trình duyệt không ném lỗi rõ ràng khi chưa cấp quyền camera / headless webview.
- **Nguyên nhân gốc:** Thiếu `min-w-0` trên các grid column/card chứa tên lỗi dài tiếng Việt trong `/qc-check` và thiếu timeout kiểm tra `video.readyState < 2` trong `CameraCaptureModal.tsx`.
- **Cách sửa:** Thêm `min-w-0` vào các container grid & defect card ở `/qc-check`, giới hạn modal `max-w-[min(100vw-24px,36rem)]`, và thêm timeout `2.5s` trong `CameraCaptureModal.tsx` để tự hiện hướng dẫn Allow Camera + nút cam **"Chọn / Chụp từ máy"** ngay lập tức.
- **Quy tắc bắt buộc để không bao giờ tái phạm:** Mọi CSS Grid chứa text tiếng Việt dài trên mobile phải có `min-w-0`; mọi component gọi `getUserMedia` phải có timeout kiểm tra `readyState` và fallback `capture="environment"` luôn bấm được.

---

### `[2026-12-19]` - Lỗi font dấu tiếng Việt trên một số tiêu đề (`.font-display` dùng `Rubik`)
- **Mô tả lỗi:** Một số tiêu đề tiếng Việt có dấu chồng (`Ế`, `Ắ`, `Ộ`, `Ự`, `Ữ`, `Ễ`, `Ậ`...) bị lệch nét / nhảy font fallback trên màn Đăng nhập và các tiêu đề trang.
- **Nguyên nhân gốc:** Font `Rubik` trên Google Fonts không có subset `vietnamese` đầy đủ (chỉ có `latin-ext`), khiến các ký tự tiếng Việt dấu chồng phải rơi về font hệ thống khác nét.
- **Cách sửa:** Thay `Rubik` bằng **`Be Vietnam Pro`** (`subsets: ["latin", "vietnamese"]`, thiết kế chuyên biệt cho chữ tiếng Việt) cho biến `--font-display-vn` và class `.font-display` trong `src/app/layout.tsx` & `src/app/globals.css`.
- **Quy tắc bắt buộc để không bao giờ tái phạm:** Tuyệt đối chỉ chọn Google Fonts có **subset `vietnamese` chính thức** (như `Be Vietnam Pro`, `Plus Jakarta Sans`, `Inter`, `Lexend`) cho mọi tiêu đề và nội dung tiếng Việt.

---

### `[2026-12-19]` - Vercel chặn deploy `next@15.2.4` (`CVE-2025-66478`) & lỗi cache `.next` khi nâng cấp
- **Mô tả lỗi:** Vercel dừng ở bước deploy với thông báo `Vulnerable version of Next.js detected (CVE-2025-66478)`. Sau khi nâng lên `next@15.5.31`, lần build đầu báo `TypeError: Cannot read properties of null (reading '1')` tại `next/font/google/loader.js:122`.
- **Nguyên nhân gốc:** `next@15.2.4` nằm trong danh sách bản dính lỗ hổng RSC RCE bị Vercel chặn tự động; cache `.next` cũ từ `15.2.4` xung đột với loader `next/font` của `15.5.31`.
- **Cách sửa:** Nâng `next` lên **`15.5.31`** (cùng dòng Next 15, vá triệt để `CVE-2025-66478`), xóa sạch `.next` và build lại (`41/41` routes, 0 lỗi).
- **Quy tắc bắt buộc để không bao giờ tái phạm:** Luôn cập nhật `next` lên bản vá bảo mật mới nhất trước khi deploy Vercel, và **luôn xóa `.next`** trước khi chạy `npm run build` ngay sau khi đổi phiên bản Next.js.

---

### `[2026-12-21]` - Ảnh trụ sở cũ dính chữ `"ECOSTEP VIETNAM"` & thiếu mã lỗi Excel / lọc chéo công đoạn ở `/qc-check`
- **Mô tả lỗi:** Ảnh `hq-campus.png` lấy từ mockup Stitch mang biển hiệu sai `"ECOSTEP VIETNAM"` (không phải `TBS GROUP`). Một số mã lỗi trong sheet `CẮT-IN ÉP`, `MAY LINE 1+2`, `GÒ` và lỗi khác của Đầu vào/In-Ép/Đế Bonding còn thiếu; đồng thời bấm tab danh mục khác trên `/qc-check` bị lọc rỗng do ràng buộc cứng `workshopId`.
- **Nguyên nhân gốc:** Chưa kiểm tra trực quan biển hiệu trên ảnh mockup; chưa đối chiếu đủ toàn bộ dòng mã lỗi trong `CÓ ĐẦY ĐỦ MÃ LỖI VÀ KPI LỖI.xlsx`.
- **Cách sửa:** Tạo lại ảnh trụ sở [hq-campus-tbs.jpg](file:///d:/tbs_qc/public/images/hq-campus-tbs.jpg) mang biển **`TBS GROUP`** sắc nét; bổ sung đầy đủ mã lỗi (`V18–V20`, `C14–C20`, `I19–I21`, `M22–M29`, `D13–D16`, `G23–G26`), thêm cơ chế auto-merge trong `readStore()`, tự reset bộ lọc khi đổi xưởng, cho phép lọc chéo danh mục + ô tìm nhanh mã lỗi trên `/qc-check`.
- **Quy tắc bắt buộc để không bao giờ tái phạm:** Luôn mở xem trực quan mọi ảnh bên ngoài trước khi đưa lên giao diện chính; mọi bảng danh mục lỗi phải có ô tìm kiếm nhanh và mã `"Lỗi khác"` rõ ràng ở từng khâu.

---

### `[2026-12-22]` - Vercel build lỗi `TypeError: Cannot read properties of null (reading '1')` tại `next/font/google/loader.js:122`
- **Mô tả lỗi:** Khi Redeploy không dùng cache trên Vercel, bước `next build` fail ở `src/app/layout.tsx` với lỗi `nextFontGoogleFontLoader` tại `loader.js:122:78`.
- **Nguyên nhân gốc:** Loader `next/font/google` của `next@15.5.31` tải CSS Google Fonts lúc build-time và parse regex thất bại khi không có build cache (hoặc Google Fonts trả CSS định dạng mới / bị gián đoạn mạng).
- **Cách sửa:** Gỡ hoàn toàn `next/font/google` khỏi [layout.tsx](file:///d:/tbs_qc/src/app/layout.tsx), chuyển sang nạp trực tiếp `<link rel="stylesheet">` Google Fonts (`Be Vietnam Pro`, `Plus Jakarta Sans`, `Dancing Script`, `Fira Code`) trong `<head>` và khai báo 4 biến CSS `--font-display-vn`, `--font-jakarta`, `--font-greeting-vn`, `--font-fira` trong [globals.css](file:///d:/tbs_qc/src/app/globals.css). Build lại sạch sẽ `48/48` routes trong `20.1s`.
- **Quy tắc bắt buộc để không bao giờ tái phạm:** Không dùng `next/font/google` fetch lúc build-time trên các dự án deploy Vercel dễ bị lỗi parser `loader.js:122`; ưu tiên `<link rel="stylesheet">` Google Fonts + CSS variable trong `:root` (hoặc self-host `.woff2`).

---

*(Các lỗi mới phát sinh trong quá trình khởi tạo code, kiểm thử và triển khai sẽ được bổ sung liên tục phía dưới theo đúng cấu trúc trên.)*

### `[2026-12-21]` - Lỗ hổng RBAC & `DIRECTOR Read-only` trên các route phụ (`cap`, `recycling`, `claims`, `critical-points`, `qc/[id]`, `cfa`) và `prisma/schema.prisma` lệch v1.0
- **Mô tả lỗi:** Một số route phụ chỉ chặn `CLAIMS_MANAGER` nên để lọt quyền ghi cho `DIRECTOR` (Read-only), `LAB_MANAGER`, `QA_LAB`; `GET /api/inspections/qc/[id]` và `GET /api/inspections/cfa` thiếu scoping theo người; `claims/page.tsx` cộng cả claim `Dismissed` vào tổng thiệt hại USD/VND; `prisma/schema.prisma` còn ở v1.0 (thiếu `CapItem`, `RecycleRecord`, `LabTestRecord`, `TaskScope` và các cột v2.3).
- **Nguyên nhân gốc:** Khi nâng cấp nhanh từ v1.0 sang v2.3 (15 tài khoản & 16 file Excel), các route mới và màn mới được siết chặt trước nhưng một số route cũ và file Prisma schema chưa được đồng bộ lại cùng lúc.
- **Cách sửa:** Khóa chặt toàn bộ 6 route + 4 UI pages theo đúng ma trận RBAC ("ai chỉ làm việc của người đó", `DIRECTOR` chỉ xem); tách tổng tiền USD/VND theo tab `Active`/`Dismissed`; cập nhật 100% `prisma/schema.prisma`, `prisma/seed.ts`, `supabase/migrations/001_init_qms.sql` lên v2.3; sửa 2 chuỗi địa chỉ cũ còn sót (`5A Xuyên Á`).
- **Quy tắc bắt buộc:** Mọi route `GET`/`POST`/`PATCH` đều phải dùng **allow-list** vai trò (`session.role === "ADMIN" || ...`) thay vì deny-list (`!== "CLAIMS_MANAGER"`), và mỗi lần thêm trường mới vào `src/types/qms.ts` bắt buộc cập nhật `prisma/schema.prisma` trong cùng commit.
