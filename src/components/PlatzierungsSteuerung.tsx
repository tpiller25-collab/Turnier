"use client";

import { useState } from "react";
import { modusFuer, PLATZIERUNG } from "@/lib/turnier/darts";
import { entfernePlatzierung, planeAllePlatzierungen, planePlatzierung, platzierungsBloecke } from "@/lib/turnier/platzierung";
import { SPORTARTEN } from "@/lib/turnier/sportarten";
import type { Turnier } from "@/lib/turnier/types";
import { DartsModusEditor } from "./DartsModusEditor";

/** Platzierungsspiele zuschalten, auch im laufenden Turnier. */
export function PlatzierungsSteuerung({
  turnier,
  aendern,
}: {
  turnier: Turnier;
  aendern: (fn: (t: Turnier) => Turnier) => Promise<void>;
}) {
  // Standard: alles auf dem ersten Board, die anderen bleiben frei für die K.-o.-Runde
  const [feld, setFeld] = useState<number | null>(0);
  const bloecke = platzierungsBloecke(turnier);
  if (!bloecke.length) return null;
  const modus = bloecke.some((b) => b.aktiv) ? modusFuer(turnier, PLATZIERUNG) : null;
  const { felder } = turnier.einstellungen;
  const { mehrzahl: orte } = SPORTARTEN[turnier.sportart].ort;
  const wer = SPORTARTEN[turnier.sportart].teilnehmer.mehrzahl;

  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold">Platzierungsspiele</h2>
        {bloecke.filter((b) => !b.aktiv).length > 1 && (
          <button
            className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
            onClick={() => aendern((t) => planeAllePlatzierungen(t, feld))}
          >
            Alle Plätze ausspielen
          </button>
        )}
      </div>
      {felder.length > 1 && bloecke.some((b) => !b.aktiv) && (
        <label className="flex items-center gap-2">
          Gespielt wird auf
          <select
            className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-semibold"
            value={feld ?? ""}
            onChange={(ev) => setFeld(ev.target.value === "" ? null : Number(ev.target.value))}
          >
            {felder.map((name, i) => (
              <option key={i} value={i}>
                nur {name}
              </option>
            ))}
            <option value="">allen {orte}</option>
          </select>
        </label>
      )}
      {bloecke.map((b) => (
        <div key={b.art} className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-semibold">
              Platz {b.von} bis {b.bis}
            </div>
            <div className="text-slate-600">
              {b.art === "tabelle"
                ? `${wer} nach der Tabelle, Nachbarn gegeneinander`
                : `Die Verlierer der ${b.art === "platz3" ? "Halbfinals" : "Viertelfinals"}`}
              , {b.anzahl} {b.anzahl === 1 ? "Spiel" : "Spiele"}.
            </div>
          </div>
          {!b.aktiv ? (
            <button
              className="rounded-lg border border-slate-300 px-4 py-2 font-semibold hover:bg-slate-50"
              onClick={() => aendern((t) => planePlatzierung(t, b.art, feld))}
            >
              Platz {b.von} bis {b.bis} ausspielen
            </button>
          ) : b.begonnen ? (
            <span className="font-semibold text-emerald-700">✓ Läuft</span>
          ) : (
            <button className="underline" onClick={() => aendern((t) => entfernePlatzierung(t, b.art))}>
              Platz {b.von} bis {b.bis} wieder entfernen
            </button>
          )}
        </div>
      ))}
      {modus && (
        <DartsModusEditor
          runden={[PLATZIERUNG]}
          modus={() => modus}
          setzen={(r, m) =>
            aendern((t) => {
              t.einstellungen.dartsModus = { ...t.einstellungen.dartsModus, [r]: m };
              return t;
            })
          }
        />
      )}
    </section>
  );
}
