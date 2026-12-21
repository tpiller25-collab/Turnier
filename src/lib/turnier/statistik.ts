import { loeseAuf } from "./auswertung";
import type { DartsStats, Turnier } from "./types";

/** Finishes zwischen 2 und 170, die mit drei Darts und Doppel-Out nicht gehen. */
const UNMOEGLICHE_FINISHES = new Set([159, 162, 163, 165, 166, 168, 169]);

export function finishMoeglich(n: number): boolean {
  return Number.isInteger(n) && n >= 2 && n <= 170 && !UNMOEGLICHE_FINISHES.has(n);
}

/** Prüft eine Statistik-Eingabe. Liefert eine Fehlermeldung oder null. */
export function pruefeStats(s: DartsStats): string | null {
  if (s.average != null && !(s.average >= 0 && s.average <= 180))
    return "Der Average liegt zwischen 0 und 180.";
  if (s.hundertachtzig != null && !(Number.isInteger(s.hundertachtzig) && s.hundertachtzig >= 0 && s.hundertachtzig <= 99))
    return "Bitte eine ganze Zahl an 180ern eintragen.";
  if (s.highFinish != null && !finishMoeglich(s.highFinish))
    return `${s.highFinish} ist kein mögliches Finish (2 bis 170, ohne 159, 162, 163, 165, 166, 168, 169).`;
  return null;
}

export function hatStats(s: DartsStats | undefined): boolean {
  return !!s && (s.average != null || s.hundertachtzig != null || s.highFinish != null);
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
}

/** Sammelt die eingetragenen Statistiken aller Spiele pro Spieler. */
export function dartsStatistik(t: Turnier): StatistikZeile[] {
  const zeilen = new Map<string, StatistikZeile & { summe: number }>();
  const zeile = (id: string) => {
    let z = zeilen.get(id);
    if (!z) {
      z = { teamId: id, spieleMitAverage: 0, average: null, besterAverage: null, hundertachtzig: 0, highFinish: null, summe: 0 };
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
      if (s!.highFinish != null) z.highFinish = Math.max(z.highFinish ?? 0, s!.highFinish);
    }
  }
  return [...zeilen.values()].map(({ summe, ...z }) => ({
    ...z,
    average: z.spieleMitAverage ? Math.round((summe / z.spieleMitAverage) * 100) / 100 : null,
  }));
}

export interface Bestenlisten {
  average: StatistikZeile[];
  hundertachtzig: StatistikZeile[];
  highFinish: StatistikZeile[];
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
  };
}
