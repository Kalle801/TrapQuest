import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TRAP QUEST - 99 Level of Pain & Glory",
  description: "Retro platformer with 99 procedurally generated levels, 17 trap types, 9 power-ups, chiptune music, achievements & more. Inspired by Trap Adventure.",
  keywords: ["Trap Quest", "Trap Adventure", "platformer", "retro game", "pixel art"],
  authors: [{ name: "Z.ai" }],
  icons: {
    icon: "https://z-cdn.chatglm.cn/z-ai/static/logo.svg",
  },
  openGraph: {
    title: "TRAP QUEST",
    description: "99 Level of Pain & Glory — a retro platformer",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "TRAP QUEST",
    description: "99 Level of Pain & Glory — a retro platformer",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
