import type { Metadata } from "next";
import { Fira_Code, Inter, Red_Hat_Display } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const redHatDisplay = Red_Hat_Display({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-red-hat-display",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
});

const firaCode = Fira_Code({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-fira-code",
});

export const metadata: Metadata = {
  title: "UNDERSTOOD — Understanding Is More Than Saying Yes",
  description:
    "Educational SaaS platform connecting teachers and students around real comprehension evidence, peer explanations, collaboration, and actionable learning insights.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      dir="ltr"
      className={`${redHatDisplay.variable} ${inter.variable} ${firaCode.variable}`}
    >
      <body className="min-h-screen bg-[#F8FAFC] text-[#0F172A] font-sans antialiased">
        {children}
        <Toaster position="top-right" richColors closeButton />
      </body>
    </html>
  );
}
