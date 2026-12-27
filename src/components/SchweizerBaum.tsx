"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { anzahlWeiter, gruppeAbgeschlossen, hatErgebnis, siegerSeite, spielEnde, tabelle, teamName } from "@/lib/turnier/auswertung";
import { bilanzText, folgtAuf, schweizerSpalten, schweizerStand, type SchweizerSpalte } from "@/lib/turnier/schweizer";
import type { Spiel, Turnier } from "@/lib/turnier/types";

/** Schweizer Runden als Baum: eine Spalte pro Runde, Kästen nach Bilanz, rechts wer weiter ist. */
export function SchweizerBaum({ turnier, jetzt }: { turnier: Turnier; jetzt: number }) {
  const rahmen = useRef<HTMLDivElement>(null);
  const flaeche = useRef<HTMLDivElement>(null);
  const [linien, setLinien] = useState<string[]>([]);

  const spalten = useMemo(() => schweizerSpalten(turnier), [turnier]);
  const gruppe = turnier.gruppen[0];
  const weiter = anzahlWeiter(turnier);
  const fertig = gruppeAbgeschlossen(turnier, gruppe.id);
  const aktuelleRunde = schweizerStand(turnier)?.runde ?? 1;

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
    const letzte = spalten.at(-1);
    for (const k of letzte?.kaesten ?? []) {
      for (const [ziel, zeilen] of [["weiter", ende.oben], ["raus", ende.unten]] as const) {
        if (!fertig || zeilen.some((z) => folgtAuf(k.bilanz, z))) liste.push([k.schluessel, ziel]);
      }
    }
    return liste;
  }, [spalten, ende, fertig]);

  // Verbindungslinien nach der tatsächlichen Lage der Kästen zeichnen
  useEffect(() => {
    const el = flaeche.current;
    if (!el) return;
    const zeichnen = () => {
      const basis = el.getBoundingClientRect();
      const kasten = new Map(
        [...el.querySelectorAll<HTMLElement>("[data-kasten]")].map((k) => [k.dataset.kasten!, k.getBoundingClientRect()]),
      );
      setLinien(
        verbindungen.flatMap(([a, b]) => {
          const von = kasten.get(a);
          const nach = kasten.get(b);
          if (!von || !nach) return [];
          const x1 = von.right - basis.left;
          const x2 = nach.left - basis.left;
          const y1 = von.top + von.height / 2 - basis.top;
          const y2 = nach.top + nach.height / 2 - basis.top;
          return [`M${x1} ${y1}H${(x1 + x2) / 2}V${y2}H${x2}`];
        }),
      );
    };
    const beobachter = new ResizeObserver(zeichnen);
    beobachter.observe(el);
    for (const k of el.querySelectorAll("[data-kasten]")) beobachter.observe(k);
    return () => beobachter.disconnect();
  }, [verbindungen]);

  // Am Handy gleich die laufende Runde zeigen
  useEffect(() => {
    const el = rahmen.current;
    const ziel = el?.querySelector<HTMLElement>(`[data-spalte="${fertig ? "ende" : aktuelleRunde}"]`);
    if (el && ziel) el.scrollLeft = ziel.offsetLeft - 16;
  }, [aktuelleRunde, fertig]);

  const name = (id: string) => teamName(turnier, id) ?? "";

  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">Schweizer Runden</h2>
      <div ref={rahmen} className="overflow-x-auto pb-2">
        <div ref={flaeche} className="relative flex min-w-max gap-8 xl:gap-10">
          <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full text-slate-500">
            {linien.map((d, i) => (
              <path key={i} d={d} fill="none" stroke="currentColor" strokeWidth={1.5} />
            ))}
          </svg>
          {spalten.map((s) => (
            <div key={s.runde} data-spalte={s.runde} className="relative flex w-48 flex-1 flex-col">
              <h3 className={`mb-2 text-center text-sm font-semibold ${s.runde === aktuelleRunde && !fertig ? "text-amber-400" : "text-slate-400"}`}>
                Runde {s.runde}
              </h3>
              <div className="flex flex-1 flex-col justify-center gap-4">
                {s.kaesten.map((k) => (
                  <Kasten key={k.schluessel} id={k.schluessel} titel={k.titel} farbe="bg-slate-950 text-white">
                    {k.spiele.map((sp) => (
                      <Paarung key={sp.id} turnier={turnier} spiel={sp} spalte={s} titel={k.titel} jetzt={jetzt} />
                    ))}
                    {k.freilos && (
                      <div className="flex justify-between gap-2 px-3 py-1.5 text-sm">
                        <span className="truncate font-semibold text-emerald-300">{name(k.freilos)}</span>
                        <span className="text-slate-400">Freilos</span>
                      </div>
                    )}
                    {!s.ausgelost && <p className="px-3 py-2 text-center text-sm italic text-slate-500">wird ausgelost</p>}
                  </Kasten>
                ))}
                {s.kaesten.length === 0 && (
                  <p className="text-center text-sm italic text-slate-500">wird ausgelost</p>
                )}
              </div>
            </div>
          ))}
          <div data-spalte="ende" className="relative flex w-44 flex-1 flex-col">
            <h3 className="mb-2 text-center text-sm font-semibold text-slate-400">Endstand</h3>
            <div className="flex flex-1 flex-col justify-center gap-4">
              <Kasten id="weiter" titel={weiter ? "Weiter" : "Sieger"} farbe="bg-amber-300 text-slate-950">
                {fertig ? (
                  <Namen zeilen={ende.oben.map((z, i) => ({ platz: i + 1, name: name(z.teamId), bilanz: bilanzText(z) }))} />
                ) : (
                  <p className="px-3 py-2 text-center text-sm text-slate-400">
                    {weiter ? `Die besten ${weiter} der Tabelle` : "Platz 1 der Tabelle"}
                  </p>
                )}
              </Kasten>
              {ende.unten.length > 0 && (
                <Kasten id="raus" titel="Ausgeschieden" farbe="bg-blue-600 text-white">
                  {fertig ? (
                    <Namen
                      zeilen={ende.unten.map((z, i) => ({ platz: weiter + i + 1, name: name(z.teamId), bilanz: bilanzText(z) }))}
                    />
                  ) : (
                    <p className="px-3 py-2 text-center text-sm text-slate-400">Ab Platz {weiter + 1}</p>
                  )}
                </Kasten>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Kasten({ id, titel, farbe, children }: { id: string; titel: string; farbe: string; children: React.ReactNode }) {
  return (
    <div data-kasten={id} className="overflow-hidden rounded-lg border border-slate-500 bg-slate-800">
      <div className={`py-1 text-center text-sm font-bold tabular-nums ${farbe}`}>{titel}</div>
      <div className="divide-y divide-slate-700">{children}</div>
    </div>
  );
}

function Paarung({
  turnier,
  spiel,
  spalte,
  titel,
  jetzt,
}: {
  turnier: Turnier;
  spiel: Spiel;
  spalte: SchweizerSpalte;
  titel: string;
  jetzt: number;
}) {
  const sieger = siegerSeite(spiel);
  const laeuft = !hatErgebnis(spiel) && new Date(spiel.beginn).getTime() <= jetzt && jetzt < spielEnde(turnier, spiel);
  const zeile = (seite: "heim" | "gast") => {
    const q = spiel[seite];
    const id = q.typ === "team" ? q.teamId : "";
    const bilanz = spalte.bilanzVon.get(id);
    const gewonnen = sieger === seite;
    return (
      <div
        className={`flex items-center justify-between gap-2 px-3 py-0.5 text-sm ${
          gewonnen ? "font-semibold text-emerald-300" : sieger ? "text-slate-400" : ""
        }`}
      >
        <span className="min-w-0 truncate" title={teamName(turnier, id) ?? ""}>
          {teamName(turnier, id)}
          {/* Gegner mit anderer Bilanz (geht bei ungerader Zahl nicht immer auf) */}
          {bilanz !== titel && <span className="ml-1 text-xs font-normal text-slate-400">({bilanz})</span>}
        </span>
        <span className="tabular-nums">{hatErgebnis(spiel) ? (seite === "heim" ? spiel.toreHeim : spiel.toreGast) : "–"}</span>
      </div>
    );
  };
  return (
    <div className={`py-1 ${laeuft ? "bg-amber-500/20" : ""}`}>
      {zeile("heim")}
      {zeile("gast")}
    </div>
  );
}

function Namen({ zeilen }: { zeilen: { platz: number; name: string; bilanz: string }[] }) {
  return (
    <ol>
      {zeilen.map((z) => (
        <li key={z.platz} className="flex justify-between gap-2 px-3 py-1 text-sm">
          <span className="truncate">
            <span className="mr-1 inline-block w-6 text-slate-400">{z.platz}.</span>
            {z.name}
          </span>
          <span className="tabular-nums text-slate-400">{z.bilanz}</span>
        </li>
      ))}
    </ol>
  );
}
