import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "NanoBanana Pro",
  description: "Pro-level AI image generation studio",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground min-h-screen`}
      >
        <header className="border-b border-border bg-surface/80 backdrop-blur-sm sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan to-cyan-dim flex items-center justify-center text-white font-bold text-sm">
                NB
              </div>
              <span className="font-semibold text-lg">NanoBanana Pro</span>
            </Link>
            <nav className="flex items-center gap-6">
              <Link
                href="/"
                className="text-sm text-gray-400 hover:text-cyan transition-colors"
              >
                Generate
              </Link>
              <Link
                href="/script-writer"
                className="text-sm text-gray-400 hover:text-cyan transition-colors"
              >
                Script Writer
              </Link>
              <Link
                href="/ad-studio"
                className="text-sm text-gray-400 hover:text-cyan transition-colors"
              >
                Ad Studio
              </Link>
              <Link
                href="/gallery"
                className="text-sm text-gray-400 hover:text-cyan transition-colors"
              >
                Gallery
              </Link>
            </nav>
          </div>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
