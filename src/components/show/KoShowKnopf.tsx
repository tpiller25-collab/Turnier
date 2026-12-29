"use client";

import { hatErgebnis } from "@/lib/turnier/auswertung";
import { showDaten, starteShow } from "@/lib/turnier/auslosungsshow";
import type { Turnier } from "@/lib/turnier/types";

/** Startet die Show für die erste K.-o.-Runde, sobald sie feststeht und noch nicht läuft. */
export function KoShowKnopf({
  turnier,
  aendern,
}: {
  turnier: Turnier;
  aendern: (fn: (t: Turnier) => Turnier) => Promise<void>;
}) {
  if (turnier.spiele.some((sp) => sp.phase === "ko" && sp.platz === undefined && hatErgebnis(sp))) return null;
  const show = showDaten(turnier, "ko");
  if (!show) return null;
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
      <div>
        <div className="font-semibold">{show.titel}</div>
        <div>Die Paarungen stehen fest. Du kannst sie als Show auf allen offenen Geräten zeigen.</div>
      </div>
      <button
        className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
        onClick={() => aendern((t) => starteShow(t, "ko"))}
      >
        {show.titel} zeigen
      </button>
    </section>
  );
}
