"use client";

import { START_PUNKTE } from "@/lib/turnier/darts";
import type { StartPunkte } from "@/lib/turnier/types";

/** Auswahl 501 oder 301 für Darts. */
export function StartPunkteWahl({ wert, setzen }: { wert: StartPunkte; setzen: (p: StartPunkte) => void }) {
  return (
    <div>
      <span className="mb-1 block text-sm font-medium">Gespielt wird</span>
      <div className="inline-flex rounded-lg border border-slate-300 bg-white p-1" role="radiogroup" aria-label="Startpunkte">
        {START_PUNKTE.map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={wert === p}
            onClick={() => setzen(p)}
            className={`rounded-md px-5 py-1.5 text-lg font-bold tabular-nums ${
              wert === p ? "bg-emerald-600 text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}
