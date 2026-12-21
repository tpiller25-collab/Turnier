"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { speicher } from "@/lib/speicher";

/** Zeigt wiederkehrenden Nutzern einen direkten Weg zu ihren Turnieren. */
export function MeineTurniereHinweis() {
  const [anzahl, setAnzahl] = useState(0);
  useEffect(() => {
    speicher()
      .liste()
      .then((l) => setAnzahl(l.length))
      .catch(() => {});
  }, []);
  if (!anzahl) return null;
  return (
    <Link
      href="/turniere"
      className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-sm text-emerald-200 hover:bg-emerald-400/20"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
      Willkommen zurück: {anzahl === 1 ? "dein Turnier" : `deine ${anzahl} Turniere`} →
    </Link>
  );
}
