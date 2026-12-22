import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PwaRegister } from "@/components/PwaRegister";

const GOOGLE_FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@500;600;700;800&family=Dancing+Script:wght@600;700&family=Fira+Code:wght@500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap";

export const metadata: Metadata = {
  title: "TBS Group QMS — Trụ sở chính · Trung tâm Giày Mẫu",
  description:
    "Hệ thống Quản lý Chất lượng QA & LAB — Trung tâm Giày Mẫu TBS Group (5A Đường Đỗ Mười, Phường Dĩ An, Thành phố Hồ Chí Minh). Admin: Kĩ sư Ngô Kim Thành.",
  manifest: "/manifest.json",
  icons: { icon: "/images/tbs-logo.png", apple: "/images/tbs-logo.png" },
};

export const viewport: Viewport = {
  themeColor: "#008744",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={GOOGLE_FONTS_URL} />
      </head>
      <body className="min-h-screen bg-[#f8fafc] font-sans text-[#0f172a] antialiased selection:bg-[#ecfdf5] selection:text-[#065f46]">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
