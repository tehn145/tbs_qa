import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Dancing_Script, Fira_Code, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { PwaRegister } from "@/components/PwaRegister";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-display-vn",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
});

const dancingScript = Dancing_Script({
  subsets: ["latin", "vietnamese"],
  weight: ["600", "700"],
  variable: "--font-greeting-vn",
});

const firaCode = Fira_Code({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--font-fira",
});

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
    <html lang="vi" className={`${beVietnamPro.variable} ${jakarta.variable} ${dancingScript.variable} ${firaCode.variable}`}>
      <body className="min-h-screen bg-[#f8fafc] font-sans text-[#0f172a] antialiased selection:bg-[#ecfdf5] selection:text-[#065f46]">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
