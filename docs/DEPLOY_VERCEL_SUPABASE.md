# HƯỚNG DẪN TRIỂN KHAI VERCEL + SUPABASE + GEMINI API

> Hệ thống QA / QMS — TBS Group (Trụ sở chính · Trung tâm Giày Mẫu, 5A Đường Đỗ Mười, Phường Dĩ An, Thành phố Hồ Chí Minh)

## 1. Deploy nhanh bản Demo lên Vercel (Chưa cần Supabase)
1. **Giữ an toàn file nội bộ:** [`.gitignore`](../.gitignore) đã loại trừ `data/tbs-qms-local-v2.json`, các file `*.xlsx`, `danh sách tài khoản cấp phát.txt`, ảnh gốc ngoài `public/images/` và `stitch_tbs_qms_gi_y_m_u/`.
2. **Cách A — Deploy qua GitHub (khuyên dùng):**
   - Tạo **Private repo** trên GitHub, rồi đẩy code:
     ```powershell
     git init
     git add .
     git status
     git commit -m "feat: TBS Group QMS v2.0 demo"
     git branch -M main
     git remote add origin https://github.com/<org-hoac-user>/<ten-repo>.git
     git push -u origin main
     ```
   - Vào [vercel.com](https://vercel.com) → **Add New → Project** → Import repo.
3. **Cách B — Deploy thẳng bằng CLI (không cần tạo repo GitHub):**
   ```powershell
   npx vercel login
   npx vercel          # bản Preview
   npx vercel --prod   # bản Demo chính thức
   ```
4. **Biến môi trường tối thiểu trên Vercel (`Settings → Environment Variables`):**
   - `QMS_SESSION_SECRET` = chuỗi ngẫu nhiên ≥ 32 ký tự
   - `QMS_DATA_MODE` = `local`
   - `GEMINI_API_KEY` = *(tùy chọn — để bật AI Gemini thật; để trống vẫn chạy fallback)*
   - `GEMINI_MODEL` = `gemini-2.5-flash`
5. **Lưu ý khi chạy Demo Serverless:**
   - Vercel cấp **HTTPS tự động**, nên **Camera Watermark**, **QR Scanner** và **PWA** hoạt động mượt trên điện thoại.
   - Do chưa nối Supabase, dữ liệu mới tạo trên bản Demo chỉ lưu tạm trong RAM và sẽ reset về seed khi cold start / redeploy.
   - *(Nếu Vercel báo lỗi bảo mật CVE-2025-66478 với `next@15.2.4`, chạy `npm install next@15.5.31` rồi test `npm run build` trước khi deploy lại.)*
6. **Tài khoản Demo chính v2.0 (mật khẩu chung `Tbs@2026`):**
   - **Admin (full quyền + Audit Log toàn bộ):** `admin@tbsgroup.vn`
   - **PGĐ QLCL WWW:** `tam.nt@tbsgroup.vn`
   - **Claims Manager (chỉ `/claims`):** `bao.th@tbsgroup.vn`
   - **QA Đầu vào / Chặt / In-Ép:** `diep.vt@tbsgroup.vn`
   - **QA Đầu vào / Vật tư:** `oai.tt@tbsgroup.vn`
   - **QA May (3 tổ) / Gò (1 tổ) / Đế + CFA:** `thoa.tk@tbsgroup.vn`
   - **QA LAB (TP LAB):** `vu.lt@tbsgroup.vn` *(và 7 nhân sự LAB khác trong file cấp phát)*

---

## 2. Chạy thử trên máy cục bộ (Local Demo Mode)
1. Cài đặt dependencies: `npm install`
2. Chạy server dev: `npm run dev` (hoặc `npm run build && npm run start`)
3. Mở trình duyệt: `http://localhost:3000` (qua Welcome 10s → `/login` → Dashboard)

---

## 3. Kết nối Supabase PostgreSQL & Storage (Giai đoạn chính thức sau Demo)
1. Tạo project mới trên [Supabase](https://supabase.com).
2. Vào **SQL Editor** và chạy file [`supabase/migrations/001_init_qms.sql`](../supabase/migrations/001_init_qms.sql) để tạo bucket `qms-evidence` (private) và bật RLS.
3. Cài Prisma Client & đẩy schema lên Supabase:
   ```bash
   npm install @prisma/client
   npx prisma generate
   npx prisma db push
   npm run db:seed
   ```
   *(Khuyến nghị bảo mật: nâng cấp `next` lên bản vá mới nhất để khắc phục cảnh báo `CVE-2025-66478` trước khi mở public trên Vercel.)*
4. Sao chép các biến môi trường từ `.env.example` vào `.env.local` (hoặc **Vercel Project Settings → Environment Variables**):
   - `QMS_SESSION_SECRET` (chuỗi ngẫu nhiên ≥ 32 ký tự)
   - `DATABASE_URL` (Transaction pooler `:6543` hoặc `:5432` của Supabase)
   - `DIRECT_URL` (Direct connection của Supabase)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY` (để bật AI Gemini Live cho phân tích 4M1E & AI Copilot)
   - `GEMINI_MODEL=gemini-2.5-flash`

## 4. Deploy bản chính thức lên Vercel (sau khi nối Supabase)
1. Đẩy source code lên GitHub repository của công ty.
2. Import repo vào [Vercel](https://vercel.com), khai báo các biến môi trường trên.
3. Deploy — Vercel tự cấp **HTTPS**, giúp **Camera Watermark**, **QR Scanner** và **PWA Offline** hoạt động mượt trên điện thoại/tablet ngoài xưởng.
