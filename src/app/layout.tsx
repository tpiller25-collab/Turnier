import type { Metadata } from "next";
import Link from "next/link";
import { KontoKnopf } from "@/components/KontoKnopf";
import "./globals.css";

export const metadata: Metadata = {
  title: "Turnierplaner",
  description:
    "Turniere für Fußball, Handball, Basketball und Volleyball planen: Gruppen, Spielplan, Live-Tabelle und K.-o.-Baum.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="de" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur print:hidden">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3">
            <Link href="/" className="flex items-center gap-2 font-bold text-slate-900">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
                🏆
              </span>
              <span className="hidden min-[400px]:inline">Turnierplaner</span>
            </Link>
            <nav className="flex items-center gap-1 text-sm">
              <Link
                href="/turniere"
                className="whitespace-nowrap rounded-lg px-2 py-1.5 font-medium text-slate-600 sm:px-3 hover:bg-slate-100 hover:text-slate-900"
              >
                <span className="sm:hidden">Turniere</span>
                <span className="hidden sm:inline">Meine Turniere</span>
              </Link>
              <KontoKnopf />
              <Link
                href="/neu"
                className="whitespace-nowrap rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
              >
                <span className="sm:hidden">+ Neu</span>
                <span className="hidden sm:inline">Neues Turnier</span>
              </Link>
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}
