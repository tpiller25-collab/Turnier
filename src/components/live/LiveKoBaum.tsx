"use client";

import { useMemo } from "react";
import { teamName, turnierSieger } from "@/lib/turnier/auswertung";
import { platzierungsSpiele } from "@/lib/turnier/platzierung";
import type { Turnier } from "@/lib/turnier/types";
import { Paarung, RundenModus, useLinien } from "./Baum";

/** K.-o.-Baum für die Live-Ansicht, mit Verbindungslinien bis zum Finale. */
export function LiveKoBaum({ turnier, jetzt, gross = false }: { turnier: Turnier; jetzt: number; gross?: boolean }) {
  const ko = useMemo(() => turnier.spiele.filter((sp) => sp.phase === "ko" && sp.platz === undefined), [turnier]);
  const verbindungen = useMemo(
    () =>
      ko.flatMap((sp) =>
        [sp.heim, sp.gast].flatMap((q) => (q.typ === "sieger" ? [[q.spielId, sp.id] as [string, string]] : [])),
      ),
    [ko],
  );
  const { flaeche, bild } = useLinien(verbindungen);
  if (!ko.length) return null;

  const platz3 = ko.find((sp) => sp.rundenName === "Spiel um Platz 3");
  const runden = [...new Set(ko.map((sp) => sp.runde))]
    .sort((a, b) => a - b)
    .map((r) =>
      ko.filter((sp) => sp.runde === r && sp !== platz3).sort((a, b) => (a.position ?? 0) - (b.position ?? 0)),
    )
    .filter((r) => r.length);
  const platzierung = platzierungsSpiele(turnier);
  const sieger = teamName(turnier, turnierSieger(turnier));

  return (
    <section>
      {sieger && (
        <div className="mb-5 animate-aufdecken rounded-lg bg-messing px-5 py-3 text-halle">
          <div className="text-lg font-semibold leading-tight">Turniersieger</div>
          <div className="text-4xl font-bold leading-none wrap-anywhere sm:text-6xl">{sieger}</div>
        </div>
      )}
      <div className="overflow-x-auto p-0.5 pb-2">
        <div ref={flaeche} className="relative flex min-w-max gap-8 xl:gap-12">
          {bild}
          {runden.map((runde) => {
            const finale = runde[0].rundenName === "Finale";
            return (
              <div key={runde[0].id} className="relative flex w-56 flex-1 flex-col">
                <h3 className={`mb-2 text-xl font-bold ${finale ? "text-messing" : ""}`}>
                  {runde[0].rundenName}
                  <RundenModus turnier={turnier} spiel={runde[0]} />
                </h3>
                <div className="flex flex-1 flex-col justify-around gap-5">
                  {runde.map((sp) => (
                    <div
                      key={sp.id}
                      data-kasten={sp.id}
                      className={`rounded-lg bg-tafel ring-1 ${finale ? "ring-2 ring-messing" : "ring-tafel-hell"}`}
                    >
                      <Paarung turnier={turnier} spiel={sp} jetzt={jetzt} gross={gross} />
                    </div>
                  ))}
                </div>
                {finale && platz3 && (
                  <div className="mt-4">
                    <h3 className="mb-1 text-lg font-semibold text-sisal-matt">Spiel um Platz 3</h3>
                    <div className="rounded-lg bg-tafel ring-1 ring-tafel-hell">
                      <Paarung turnier={turnier} spiel={platz3} jetzt={jetzt} gross={gross} />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {platzierung.length > 0 && (
        <div className="mt-5">
          <h2 className="mb-2 text-xl font-bold">
            Platzierungsspiele
            <RundenModus turnier={turnier} spiel={platzierung[0]} />
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {platzierung.map((sp) => (
              <div key={sp.id} className="min-w-0 rounded-lg bg-tafel ring-1 ring-tafel-hell">
                <div className="px-3 pt-1.5 text-base text-sisal-matt">{sp.rundenName}</div>
                <Paarung turnier={turnier} spiel={sp} jetzt={jetzt} gross={gross} />
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
