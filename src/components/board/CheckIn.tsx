"use client";

import { useState } from "react";
import type { Seite } from "@/lib/turnier/scoreboard";

/** Beide Spieler tippen auf ihren Namen, dann wird gewählt, wer anfängt. */
export function CheckIn({
  titel,
  modus,
  heim,
  gast,
  woanders,
  starten,
  zurueck,
}: {
  titel: string;
  modus: string;
  heim: string;
  gast: string;
  /** Das Spiel wird schon auf einem anderen Gerät gezählt. */
  woanders: boolean;
  starten: (starter: Seite) => void;
  zurueck: () => void;
}) {
  const [da, setDa] = useState<Record<Seite, boolean>>({ heim: false, gast: false });
  const beide = da.heim && da.gast;

  const kachel = (seite: Seite, name: string) => (
    <button
      onClick={() => (beide ? starten(seite) : setDa({ ...da, [seite]: !da[seite] }))}
      className={`flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center gap-4 rounded-[2rem] p-4 transition-colors duration-300 ${
        beide ? "bg-[#0a84ff] active:bg-[#0060c0]" : da[seite] ? "bg-[#12381f]" : "bg-[#1c1c1e] active:bg-[#2c2c2e]"
      }`}
    >
      <span className="line-clamp-2 max-w-full text-4xl font-semibold tracking-tight wrap-anywhere sm:text-6xl">{name}</span>
      <span className={`text-lg sm:text-2xl ${beide ? "" : da[seite] ? "text-[#30d158]" : "text-[#98989d]"}`}>
        {beide ? "fängt an" : da[seite] ? "✓ Eingecheckt" : "Tippen zum Einchecken"}
      </span>
    </button>
  );

  return (
    <div className="flex h-full flex-col gap-4 p-4 sm:p-6">
      <header className="flex items-center justify-between gap-4">
        <button onClick={zurueck} className="-m-2 p-2 text-lg text-[#409cff]">
          Zurück
        </button>
        <span className="min-w-0 truncate text-right text-[#98989d]">{titel}</span>
      </header>
      <div className="text-center">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">{beide ? "Wer fängt an?" : "Wer ist da?"}</h1>
        <p className="mt-1 text-[#98989d] sm:text-xl">{modus}</p>
        {woanders && (
          <p className="mt-2 text-[#ffd60a]">Dieses Spiel wird schon auf einem anderen Gerät gezählt.</p>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4 landscape:flex-row">
        {kachel("heim", heim)}
        {kachel("gast", gast)}
      </div>
    </div>
  );
}
