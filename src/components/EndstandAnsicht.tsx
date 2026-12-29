"use client";

import { useBilder } from "@/lib/bilder";
import { teamName } from "@/lib/turnier/auswertung";
import { endstand, type EndstandZeile } from "@/lib/turnier/endstand";
import type { Turnier } from "@/lib/turnier/types";

const MEDAILLEN = ["🥇", "🥈", "🥉"];

/** Abschluss des Turniers: Siegertreppchen und darunter alle weiteren Plätze. */
export function EndstandAnsicht({ turnier, dunkel = false }: { turnier: Turnier; dunkel?: boolean }) {
  const bilder = useBilder(turnier);
  const zeilen = endstand(turnier);
  if (!zeilen) return null;
  const treppchen = zeilen.filter((z) => z.platz <= 3 && z.offenBis === null);
  const rest = zeilen.filter((z) => !treppchen.includes(z));
  const spalteLang = Math.ceil(rest.length / 2);
  const offen = rest.some((z) => z.offenBis !== null);
  const name = (z: EndstandZeile) => teamName(turnier, z.teamId) ?? "?";

  const stufe: Record<number, string> = dunkel
    ? {
        1: "order-1 sm:order-2 sm:pb-16 bg-messing text-halle",
        2: "order-2 sm:order-1 sm:pb-9 bg-sisal text-halle",
        3: "order-3 sm:pb-4 bg-tafel-hell text-sisal",
      }
    : {
        1: "order-1 sm:order-2 sm:pb-16 bg-amber-300 text-amber-950",
        2: "order-2 sm:order-1 sm:pb-9 bg-slate-200 text-slate-900",
        3: "order-3 sm:pb-4 bg-orange-200 text-orange-950",
      };

  return (
    <section aria-label="Endstand">
      <h2 className={dunkel ? "mb-3 text-3xl font-bold" : "mb-3 text-xl font-bold"}>Endstand</h2>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-3">
        {treppchen.map((z) => (
          <div
            key={z.teamId}
            // Von hinten aufgedeckt, der Sieger kommt zuletzt
            style={{ animationDelay: `${(3 - z.platz) * 900}ms` }}
            className={`min-w-0 flex-1 animate-aufdecken rounded-xl px-4 py-3 sm:pt-4 sm:text-center ${stufe[z.platz]}`}
          >
            <div className="flex items-center gap-3 sm:block">
              {bilder[z.teamId] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={bilder[z.teamId]}
                  alt=""
                  className={`aspect-[3/4] shrink-0 rounded-lg object-cover object-top sm:mx-auto sm:mb-3 ${
                    z.platz === 1 ? "w-28 sm:w-full sm:max-w-60" : "w-20 sm:w-full sm:max-w-44"
                  }`}
                />
              )}
              <div className={z.platz === 1 ? "text-5xl sm:text-6xl" : "text-4xl sm:text-5xl"}>{MEDAILLEN[z.platz - 1]}</div>
              <div className="min-w-0">
                <div className="font-semibold">{z.platz === 1 ? "Turniersieger" : `Platz ${z.platz}`}</div>
                <div
                  className={`font-bold leading-tight wrap-anywhere ${z.platz === 1 ? "text-4xl sm:text-5xl" : "text-2xl sm:text-3xl"}`}
                >
                  {name(z)}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
      {rest.length > 0 && (
        <div className="mt-3 grid gap-x-3 sm:grid-cols-2">
          {[rest.slice(0, spalteLang), rest.slice(spalteLang)].map((spalte, i) => (
            <ul key={i}>
              {spalte.map((z) => (
                <li
                  key={z.teamId}
                  className={`mb-1 flex items-center gap-3 rounded-lg px-3 py-1.5 ${Object.keys(bilder).length ? "min-h-[4.25rem]" : ""} ${
                    dunkel ? "bg-tafel text-2xl ring-1 ring-tafel-hell" : "border border-slate-200 bg-white"
                  }`}
                >
                  <span className={`shrink-0 tabular-nums ${dunkel ? "text-sisal-matt" : "text-slate-500"} ${offen ? "w-20" : "w-9"}`}>
                    {z.offenBis === null ? `${z.platz}.` : `${z.platz}.–${z.offenBis}.`}
                  </span>
                  {bilder[z.teamId] && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={bilder[z.teamId]} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover object-top" />
                  )}
                  <span className="min-w-0 flex-1 truncate font-semibold">{name(z)}</span>
                  {z.offenBis !== null && (
                    <span className={dunkel ? "shrink-0 text-lg text-sisal-matt" : "shrink-0 text-sm text-slate-500"}>noch offen</span>
                  )}
                </li>
              ))}
            </ul>
          ))}
        </div>
      )}
    </section>
  );
}
