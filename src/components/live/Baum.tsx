"use client";

import { useEffect, useRef, useState } from "react";
import { anzeigeName, hatErgebnis, siegerSeite, spielEnde } from "@/lib/turnier/auswertung";
import { modusFuerSpiel, modusKurz } from "@/lib/turnier/darts";
import { liveText } from "@/lib/turnier/scoreboard";
import type { Spiel, Turnier } from "@/lib/turnier/types";
import { uhrzeit } from "@/lib/format";

/**
 * Verbindungslinien zwischen Kästen (Elemente mit data-kasten), nach ihrer tatsächlichen Lage.
 * verbindungen muss zwischen Renderings gleich bleiben (useMemo).
 */
export function useLinien(verbindungen: [string, string][]) {
  const flaeche = useRef<HTMLDivElement>(null);
  const [linien, setLinien] = useState<string[]>([]);

  useEffect(() => {
    const el = flaeche.current;
    if (!el) return;
    const kaesten = [...el.querySelectorAll<HTMLElement>("[data-kasten]")];
    // offset statt getBoundingClientRect: unabhängig von laufenden Animationen
    const lage = (k: HTMLElement) => {
      let x = 0;
      let y = 0;
      for (let e: HTMLElement | null = k; e && e !== el; e = e.offsetParent as HTMLElement | null) {
        x += e.offsetLeft;
        y += e.offsetTop;
      }
      return { links: x, rechts: x + k.offsetWidth, mitte: y + k.offsetHeight / 2 };
    };
    const zeichnen = () => {
      const lagen = new Map(kaesten.map((k) => [k.dataset.kasten!, lage(k)]));
      setLinien(
        verbindungen.flatMap(([a, b]) => {
          const von = lagen.get(a);
          const nach = lagen.get(b);
          if (!von || !nach) return [];
          return [`M${von.rechts} ${von.mitte}H${(von.rechts + nach.links) / 2}V${nach.mitte}H${nach.links}`];
        }),
      );
    };
    const beobachter = new ResizeObserver(zeichnen);
    beobachter.observe(el);
    kaesten.forEach((k) => beobachter.observe(k));
    return () => beobachter.disconnect();
  }, [verbindungen]);

  const bild = (
    <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full text-[#5d6f65]">
      {linien.map((d, i) => (
        <path key={i} d={d} fill="none" stroke="currentColor" strokeWidth={2} />
      ))}
    </svg>
  );
  return { flaeche, bild };
}

export function laeuftGerade(t: Turnier, sp: Spiel, jetzt: number): boolean {
  if (hatErgebnis(sp)) return false;
  return !!sp.live || (new Date(sp.beginn).getTime() <= jetzt && jetzt < spielEnde(t, sp));
}

/** Nur Darts: Spielmodus unter dem Rundennamen, z. B. "501 · Bo3 Legs · Single Out". */
export function RundenModus({ turnier, spiel }: { turnier: Turnier; spiel: Spiel | undefined }) {
  const modus = spiel && modusFuerSpiel(turnier, spiel);
  if (!modus) return null;
  return <span className="block text-base font-medium leading-5 text-sisal-matt">{modusKurz(modus)}</span>;
}

/** Zwei Zeilen: Der Sieger liegt auf hellem Grund, offene Spiele zeigen Uhrzeit und Board. */
export function Paarung({
  turnier,
  spiel,
  jetzt,
  zusatz,
  gross = false,
}: {
  turnier: Turnier;
  spiel: Spiel;
  jetzt: number;
  gross?: boolean;
  zusatz?: (seite: "heim" | "gast") => string | null;
}) {
  const sieger = siegerSeite(spiel);
  const fertig = hatErgebnis(spiel);
  const laeuft = laeuftGerade(turnier, spiel, jetzt);
  const zeile = (seite: "heim" | "gast") => {
    const n = anzeigeName(turnier, spiel[seite]);
    const stand = seite === "heim" ? spiel.toreHeim : spiel.toreGast;
    const ent = seite === "heim" ? spiel.entscheidungHeim : spiel.entscheidungGast;
    const extra = zusatz?.(seite);
    return (
      <div
        className={`flex items-center justify-between gap-2 rounded px-2 ${gross ? "text-2xl leading-9" : "text-lg leading-6"} ${
          sieger === seite
            ? "bg-sisal font-bold text-halle"
            : sieger
              ? "font-medium text-sisal-matt"
              : "font-semibold"
        }`}
      >
        <span className={`min-w-0 truncate ${n.fest ? "" : "font-medium text-sisal-matt"}`} title={n.name}>
          {n.name}
          {extra && <span className="ml-1.5 text-sm font-medium opacity-75">{extra}</span>}
        </span>
        {fertig ? (
          <span className="tabular-nums">
            {stand}
            {ent != null && <sup className="ml-0.5 text-xs">({ent})</sup>}
          </span>
        ) : (
          <span className={`shrink-0 ${gross ? "text-lg" : "text-sm"} font-medium tabular-nums ${laeuft ? "text-signal" : "text-sisal-matt"}`}>
            {seite === "heim" ? (spiel.live ? `läuft ${liveText(spiel.live)}` : laeuft ? "läuft" : uhrzeit(spiel.beginn)) : turnier.einstellungen.felder[spiel.feld]}
          </span>
        )}
      </div>
    );
  };
  return (
    <div className="px-1 py-1">
      {zeile("heim")}
      {zeile("gast")}
    </div>
  );
}
