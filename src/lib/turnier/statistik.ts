import { loeseAuf } from "./auswertung";
import type { DartsStats, Turnier } from "./types";

/** Finishes zwischen 2 und 170, die mit drei Darts und Doppel-Out nicht gehen. */
const UNMOEGLICHE_FINISHES = new Set([159, 162, 163, 165, 166, 168, 169]);

/** Bei Single Out geht mehr (bis 180), nur diese Werte schafft man mit drei Darts nicht. */
const UNMOEGLICH_SINGLE_OUT = new Set([163, 166, 169, 172, 173, 175, 176, 178, 179]);

export function finishMoeglich(n: number, singleOut = false): boolean {
  if (singleOut) return Number.isInteger(n) && n >= 1 && n <= 180 && !UNMOEGLICH_SINGLE_OUT.has(n);
  return Number.isInteger(n) && n >= 2 && n <= 170 && !UNMOEGLICHE_FINISHES.has(n);
}

/** Prüft eine Statistik-Eingabe. Liefert eine Fehlermeldung oder null. */
export function pruefeStats(s: DartsStats, singleOut = false): string | null {
  if (s.average != null && !(s.average >= 0 && s.average <= 180))
    return "Der Average liegt zwischen 0 und 180.";
  if (s.hundertachtzig != null && !(Number.isInteger(s.hundertachtzig) && s.hundertachtzig >= 0 && s.hundertachtzig <= 99))
    return "Bitte eine ganze Zahl an 180ern eintragen.";
  for (const f of finishesVon(s))
    if (!finishMoeglich(f, singleOut))
      return singleOut
        ? `${f} ist auch mit Single Out kein mögliches Finish.`
        : `${f} ist kein mögliches Finish (2 bis 170, ohne 159, 162, 163, 165, 166, 168, 169).`;
  return null;
}

/** Alle Finishes eines Spiels. Ältere Einträge haben nur highFinish. */
export function finishesVon(s: DartsStats | undefined): number[] {
  if (!s) return [];
  if (s.finishes) return s.finishes;
  return s.highFinish != null ? [s.highFinish] : [];
}

/** Liest "121, 104 100" als [121, 104, 100]. Liefert null bei ungültigen Zeichen. */
export function leseFinishes(text: string): number[] | null {
  const teile = text.split(/[\s,;.+\/]+/).filter(Boolean);
  const zahlen = teile.map(Number);
  return zahlen.every((n) => Number.isInteger(n)) ? zahlen : null;
}

export function hatStats(s: DartsStats | undefined): boolean {
  return !!s && (s.average != null || s.hundertachtzig != null || finishesVon(s).length > 0);
}

export interface StatistikZeile {
  teamId: string;
  /** Spiele mit eingetragenem Average. */
  spieleMitAverage: number;
  /** Durchschnitt der Spiel-Averages. */
  average: number | null;
  besterAverage: number | null;
  hundertachtzig: number;
  highFinish: number | null;
  /** Alle Finishes im Turnier, absteigend. */
  finishes: number[];
}

/** Sammelt die eingetragenen Statistiken aller Spiele pro Spieler. */
export function dartsStatistik(t: Turnier): StatistikZeile[] {
  const zeilen = new Map<string, StatistikZeile & { summe: number }>();
  const zeile = (id: string) => {
    let z = zeilen.get(id);
    if (!z) {
      z = { teamId: id, spieleMitAverage: 0, average: null, besterAverage: null, hundertachtzig: 0, highFinish: null, finishes: [], summe: 0 };
      zeilen.set(id, z);
    }
    return z;
  };
  for (const sp of t.spiele) {
    for (const [quelle, s] of [
      [sp.heim, sp.statsHeim],
      [sp.gast, sp.statsGast],
    ] as const) {
      if (!hatStats(s)) continue;
      const id = loeseAuf(t, quelle);
      if (!id) continue;
      const z = zeile(id);
      if (s!.average != null) {
        z.spieleMitAverage++;
        z.summe += s!.average;
        z.besterAverage = Math.max(z.besterAverage ?? 0, s!.average);
      }
      z.hundertachtzig += s!.hundertachtzig ?? 0;
      for (const f of finishesVon(s)) {
        z.finishes.push(f);
        z.highFinish = Math.max(z.highFinish ?? 0, f);
      }
    }
  }
  return [...zeilen.values()].map(({ summe, ...z }) => ({
    ...z,
    finishes: [...z.finishes].sort((a, b) => b - a),
    average: z.spieleMitAverage ? Math.round((summe / z.spieleMitAverage) * 100) / 100 : null,
  }));
}

/** Ab dieser Punktzahl zählt ein Finish als High Finish. */
export const HIGH_FINISH_AB = 100;

export interface FinishEintrag {
  teamId: string;
  wert: number;
}

export interface Bestenlisten {
  average: StatistikZeile[];
  hundertachtzig: StatistikZeile[];
  highFinish: StatistikZeile[];
  /** Alle Finishes ab 100 einzeln, höchste zuerst. */
  highFinishes: FinishEintrag[];
}

export function bestenlisten(t: Turnier): Bestenlisten {
  const z = dartsStatistik(t);
  const name = (id: string) => t.teams.find((x) => x.id === id)?.name ?? "";
  const nachName = (a: StatistikZeile, b: StatistikZeile) => name(a.teamId).localeCompare(name(b.teamId), "de");
  return {
    average: z.filter((x) => x.average !== null).sort((a, b) => b.average! - a.average! || nachName(a, b)),
    hundertachtzig: z
      .filter((x) => x.hundertachtzig > 0)
      .sort((a, b) => b.hundertachtzig - a.hundertachtzig || nachName(a, b)),
    highFinish: z.filter((x) => x.highFinish !== null).sort((a, b) => b.highFinish! - a.highFinish! || nachName(a, b)),
    highFinishes: z
      .flatMap((x) => x.finishes.filter((f) => f >= HIGH_FINISH_AB).map((wert) => ({ teamId: x.teamId, wert })))
      .sort((a, b) => b.wert - a.wert || name(a.teamId).localeCompare(name(b.teamId), "de")),
  };
}
