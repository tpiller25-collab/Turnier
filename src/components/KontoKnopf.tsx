"use client";

import Link from "next/link";
import { useKonto } from "@/lib/useTurnier";

/** Anmelde-Knopf bzw. E-Mail im Header. Ohne Supabase unsichtbar. */
export function KontoKnopf() {
  const konto = useKonto();
  if (!konto) return null;
  if (konto.anonym || !konto.email)
    return (
      <Link
        href="/anmelden"
        className="whitespace-nowrap rounded-lg px-2 py-1.5 font-medium sm:px-3 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      >
        Anmelden
      </Link>
    );
  return (
    <Link
      href="/anmelden"
      title={`Angemeldet als ${konto.email}`}
      className="grid h-8 w-8 place-items-center rounded-full bg-emerald-100 text-sm font-bold uppercase text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-200"
    >
      {konto.email[0]}
    </Link>
  );
}
