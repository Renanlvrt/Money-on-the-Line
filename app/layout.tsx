import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Money on the Line",
  description: "AI mystery-patient calls that score and train your front desk.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <header className="sticky top-0 z-10 border-b border-line bg-ink/70 backdrop-blur">
          <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-money text-ink">£</span>
              Money on the Line
            </Link>
            <div className="flex gap-6 text-sm text-muted">
              <Link href="/" className="hover:text-foreground">Mystery call</Link>
              <Link href="/dashboard" className="hover:text-foreground">Dashboard</Link>
              <Link href="/voice" className="hover:text-foreground">My voice</Link>
              <a href="/frontdoor/manager-portal.html" className="hover:text-foreground">Manager portal</a>
              <a href="/frontdoor/staff-training.html" className="hover:text-foreground">Staff training</a>
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">{children}</main>
      </body>
    </html>
  );
}
