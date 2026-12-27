import type { Metadata } from "next";
import "./globals.css";
import StudioChrome from "@/components/StudioChrome";

export const metadata: Metadata = {
  title: "Idea2App — Accenture Corporate AI Engineering Studio",
  description:
    "Enterprise AI-powered no-code application engineering platform. Transform business ideas, voice, or UI designs into secure full-stack software.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#06080f] text-slate-100 antialiased selection:bg-violet-500/30 selection:text-cyan-200 transition-colors duration-200">
        {children}
        <StudioChrome />
      </body>
    </html>
  );
}
