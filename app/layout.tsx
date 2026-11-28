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
  const fd = Boolean(process.env.SIM_HOME); // port 5555: FrontDoor design everywhere
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased${fd ? " fd-theme" : ""}`}>
      <body className="min-h-full flex flex-col">
        {fd && <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" precedence="default" />}
        <header className="sticky top-0 z-10 border-b border-line bg-ink/70 backdrop-blur">
          <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className={`grid h-7 w-7 place-items-center bg-money text-ink ${fd ? "rounded-full text-xs font-bold" : "rounded-lg"}`}>{fd ? "F" : "£"}</span>
              {fd ? "FrontDoor" : "Money on the Line"}
            </Link>
            <div className="flex gap-6 text-sm text-muted">
              {fd && <Link href="/sim" className="hover:text-foreground">Live demo</Link>}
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
