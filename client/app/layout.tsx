import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Navbat.uz — Online Queue Booking",
  description: "Klinika, bank, salon va davlat xizmatlari uchun onlayn navbat",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz">
      <body>
        <Providers>
          <header className="bg-brand text-white">
            <nav className="mx-auto max-w-5xl flex items-center gap-6 px-4 py-3">
              <Link href="/" className="font-bold text-lg">
                Navbat.uz
              </Link>
              <Link href="/services" className="hover:underline">
                Xizmatlar
              </Link>
              <Link href="/dashboard" className="hover:underline">
                Dashboard
              </Link>
              <div className="ml-auto flex gap-4">
                <Link href="/login" className="hover:underline">
                  Kirish
                </Link>
                <Link href="/register" className="hover:underline">
                  Roʻyxatdan oʻtish
                </Link>
              </div>
            </nav>
          </header>
          <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
