"use client";

import { useEffect, useMemo, useRef } from "react";
import { anzahlWeiter, gruppeAbgeschlossen, tabelle, teamName } from "@/lib/turnier/auswertung";
import { bilanzText, folgtAuf, schweizerSpalten, schweizerStand, type Bilanz } from "@/lib/turnier/schweizer";
import type { Turnier } from "@/lib/turnier/types";
import { Paarung, RundenModus, useLinien } from "./Baum";

/** Grün für mehr Siege, Rot für mehr Niederlagen, wie die Ringe der Dartscheibe. */
function bilanzFarbe(b: Bilanz): string {
  if (b.siege > b.niederlagen) return "bg-scheibe-gruen";
  if (b.siege < b.niederlagen) return "bg-scheibe-rot";
  return "bg-tafel-hell";
}

/** Schweizer Runden als Baum: eine Spalte pro Runde, Kästen nach Bilanz, rechts wer weiter ist. */
export function SchweizerBaum({ turnier, jetzt }: { turnier: Turnier; jetzt: number }) {
  const rahmen = useRef<HTMLDivElement>(null);
  const spalten = useMemo(() => schweizerSpalten(turnier), [turnier]);
  const gruppe = turnier.gruppen[0];
  const weiter = anzahlWeiter(turnier);
  const fertig = gruppeAbgeschlossen(turnier, gruppe.id);
  const aktuelleRunde = schweizerStand(turnier)?.runde || 1;

  const ende = useMemo(() => {
    const tab = tabelle(turnier, gruppe.id);
    // Ohne K.-o.-Runde gewinnt der Tabellenerste
    const oben = weiter || 1;
    return { oben: tab.slice(0, oben), unten: weiter ? tab.slice(oben) : [] };
  }, [turnier, gruppe.id, weiter]);

  const verbindungen = useMemo(() => {
    const liste: [string, string][] = [];
    spalten.forEach((s, i) => {
      for (const von of s.kaesten)
        for (const nach of spalten[i + 1]?.kaesten ?? [])
          if (folgtAuf(von.bilanz, nach.bilanz)) liste.push([von.schluessel, nach.schluessel]);
    });
    for (const k of spalten.at(-1)?.kaesten ?? []) {
      for (const [ziel, zeilen] of [["weiter", ende.oben], ["raus", ende.unten]] as const) {
        if (!fertig || zeilen.some((z) => folgtAuf(k.bilanz, z))) liste.push([k.schluessel, ziel]);
      }
    }
    return liste;
  }, [spalten, ende, fertig]);
  const { flaeche, bild } = useLinien(verbindungen);

  // Am Handy gleich die laufende Runde zeigen
  useEffect(() => {
    const el = rahmen.current;
    const ziel = el?.querySelector<HTMLElement>(`[data-spalte="${fertig ? "ende" : aktuelleRunde}"]`);
    if (el && ziel) el.scrollLeft = ziel.offsetLeft - 16;
  }, [aktuelleRunde, fertig]);

  const name = (id: string) => teamName(turnier, id) ?? "";

  return (
    <div ref={rahmen} className="overflow-x-auto p-px pb-2">
      <div ref={flaeche} className="relative flex min-w-max gap-7 2xl:gap-8">
        {bild}
        {spalten.map((s) => {
          const aktuell = s.runde === aktuelleRunde && !fertig;
          return (
            <div key={s.runde} data-spalte={s.runde} className="relative flex w-52 flex-1 flex-col">
              <h3 className={`mb-2 text-xl font-bold ${aktuell ? "" : "text-sisal-matt"}`}>
                Runde {s.runde}
                <RundenModus turnier={turnier} spiel={turnier.spiele.find((sp) => sp.phase === "gruppe" && sp.runde === s.runde)} />
              </h3>
              <div className="flex flex-1 flex-col justify-center gap-3">
                {s.kaesten.map((k, i) => (
                  <Kasten
                    // Neuer Schlüssel beim Auslosen: Die Paarungen werden sichtbar aufgedeckt
                    key={`${k.schluessel}:${s.ausgelost}`}
                    id={k.schluessel}
                    titel={k.titel}
                    farbe={bilanzFarbe(k.bilanz)}
                    verzoegerung={aktuell ? i * 120 : 0}
                    offen={!s.ausgelost}
                  >
                    {k.spiele.map((sp) => (
                      <Paarung
                        key={sp.id}
                        turnier={turnier}
                        spiel={sp}
                        jetzt={jetzt}
                        zusatz={(seite) => {
                          // Gegner mit anderer Bilanz (geht nicht immer auf)
                          const q = sp[seite];
                          const b = q.typ === "team" ? s.bilanzVon.get(q.teamId) : undefined;
                          return b && b !== k.titel ? `(${b})` : null;
                        }}
                      />
                    ))}
                    {k.freilos && (
                      <div className="flex justify-between gap-2 px-3 py-1 text-lg leading-6">
                        <span className="truncate font-semibold">{name(k.freilos)}</span>
                        <span className="text-sisal-matt">Freilos</span>
                      </div>
                    )}
                  </Kasten>
                ))}
                {s.kaesten.length === 0 && <p className="text-lg text-sisal-matt">Wird noch ausgelost</p>}
              </div>
            </div>
          );
        })}
        <div data-spalte="ende" className="relative flex w-48 flex-1 flex-col">
          <h3 className={`mb-2 text-xl font-bold ${fertig ? "" : "text-sisal-matt"}`}>
            {weiter ? `Nach Runde ${spalten.length}` : "Endstand"}
            {turnier.sportart === "darts" && <span className="block text-base">&nbsp;</span>}
          </h3>
          <div className="flex flex-1 flex-col justify-center gap-3">
            <Kasten key={`weiter:${fertig}`} id="weiter" titel={weiter ? "Weiter" : "Sieger"} farbe="bg-messing text-halle">
              {fertig ? (
                <Namen zeilen={ende.oben.map((z, i) => ({ platz: i + 1, name: name(z.teamId), bilanz: bilanzText(z) }))} />
              ) : (
                <p className="px-3 py-1.5 text-lg text-sisal-matt">
                  {weiter ? `Platz 1 bis ${weiter}` : "Platz 1 der Tabelle"}
                </p>
              )}
            </Kasten>
            {ende.unten.length > 0 && (
              <Kasten key={`raus:${fertig}`} id="raus" titel="Ausgeschieden" farbe="bg-tafel-hell">
                {fertig ? (
                  <Namen
                    matt
                    zeilen={ende.unten.map((z, i) => ({ platz: weiter + i + 1, name: name(z.teamId), bilanz: bilanzText(z) }))}
                  />
                ) : (
                  <p className="px-3 py-1.5 text-lg text-sisal-matt">Ab Platz {weiter + 1}</p>
                )}
              </Kasten>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Kasten({
  id,
  titel,
  farbe,
  verzoegerung = 0,
  offen = false,
  children,
}: {
  id: string;
  titel: string;
  farbe: string;
  verzoegerung?: number;
  /** Noch nicht ausgelost: nur die Kopfzeile, zurückgenommen. */
  offen?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      data-kasten={id}
      className="animate-aufdecken overflow-hidden rounded-lg bg-tafel ring-1 ring-tafel-hell"
      style={{ animationDelay: `${verzoegerung}ms` }}
    >
      <div
        className={`px-3 text-xl font-bold leading-8 tabular-nums ${offen ? "py-1 text-sisal-matt" : farbe}`}
      >
        {titel}
      </div>
      {!offen && <div className="divide-y divide-tafel-hell">{children}</div>}
    </div>
  );
}

function Namen({ zeilen, matt = false }: { zeilen: { platz: number; name: string; bilanz: string }[]; matt?: boolean }) {
  return (
    <ol className={`py-1 ${matt ? "text-sisal-matt" : "font-semibold"}`}>
      {zeilen.map((z) => (
        <li key={z.platz} className="flex gap-2 px-3 text-lg leading-7 tabular-nums">
          <span className="w-5 shrink-0 font-medium text-sisal-matt">{z.platz}</span>
          <span className="min-w-0 flex-1 truncate">{z.name}</span>
          <span className="font-medium text-sisal-matt">{z.bilanz}</span>
        </li>
      ))}
    </ol>
  );
}
