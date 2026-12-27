"use client";

import { modusText, rundenTitel, START_PUNKTE } from "@/lib/turnier/darts";
import type { DartsModus, StartPunkte } from "@/lib/turnier/types";

interface Props {
  runden: string[];
  modus: (runde: string) => DartsModus;
  setzen: (runde: string, m: DartsModus) => void;
}

const feld =
  "rounded-lg border border-slate-300 bg-white px-2 py-1.5 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200";

/** Pro Runde einstellen: 501 oder 301, First to N Legs oder Sätze. */
export function DartsModusEditor({ runden, modus, setzen }: Props) {
  return (
    <div className="divide-y divide-slate-100">
      {runden.map((r) => {
        const m = modus(r);
        const titel = rundenTitel(r);
        return (
          <div key={r} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
            <span className="w-36 font-medium">{titel}</span>
            <select
              aria-label={`${titel}: 501 oder 301`}
              className={`${feld} font-semibold tabular-nums`}
              value={m.startPunkte ?? 501}
              onChange={(ev) => setzen(r, { ...m, startPunkte: Number(ev.target.value) as StartPunkte })}
            >
              {START_PUNKTE.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <span className="text-sm text-slate-600">First to</span>
            <input
              type="number"
              min={1}
              max={20}
              aria-label={`${titel}: zum Sieg nötig`}
              className={`${feld} w-16 text-center`}
              value={m.zumSieg}
              onChange={(ev) =>
                setzen(r, { ...m, zumSieg: Math.max(1, Math.min(20, Number(ev.target.value) || 1)) })
              }
            />
            <select
              aria-label={`${titel}: Legs oder Sätze`}
              className={feld}
              value={m.einheit}
              onChange={(ev) => setzen(r, { ...m, einheit: ev.target.value as DartsModus["einheit"] })}
            >
              <option value="legs">Legs</option>
              <option value="saetze">Sätze</option>
            </select>
            <select
              aria-label={`${titel}: Double Out oder Single Out`}
              className={feld}
              value={m.out ?? "double"}
              onChange={(ev) => setzen(r, { ...m, out: ev.target.value as DartsModus["out"] })}
            >
              <option value="double">Double Out</option>
              <option value="single">Single Out</option>
            </select>
            <span className="text-xs text-slate-500">
              {modusText(m).replace(/^First to \d+ \S+ /, "")}
              {m.einheit === "saetze" && " · 1 Satz = First to 3 Legs"}
            </span>
          </div>
        );
      })}
    </div>
  );
}
