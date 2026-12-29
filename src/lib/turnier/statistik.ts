import { loeseAuf } from "./auswertung";
import type { DartsStats, Turnier, WurfStats } from "./types";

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

/** Rechnet die Wurf-Werte mehrerer Spiele zusammen. null, wenn es keine gibt. */
export function summiereWuerfe(liste: (WurfStats | undefined)[]): WurfStats | null {
  const da = liste.filter((w): w is WurfStats => !!w);
  if (!da.length) return null;
  return da.reduce((a, b) => {
    const summe = Object.fromEntries(
      (Object.keys(a) as (keyof WurfStats)[])
        .filter((k): k is Exclude<keyof WurfStats, "felder"> => k !== "felder")
        .map((k) => [k, (a[k] ?? 0) + (b[k] ?? 0)]),
    ) as unknown as WurfStats;
    const felder = { ...a.felder };
    for (const [k, n] of Object.entries(b.felder ?? {})) felder[k] = (felder[k] ?? 0) + n;
    const legs = [a.bestesLeg, b.bestesLeg].filter((n) => n !== null);
    return {
      ...summe,
      ...(a.felder || b.felder ? { felder } : {}),
      hoechsteAufnahme: Math.max(a.hoechsteAufnahme, b.hoechsteAufnahme),
      bestesLeg: legs.length ? Math.min(...legs) : null,
    };
  });
}

/** Average der ersten neun Darts jedes Legs. */
export function first9(w: WurfStats): number | null {
  return w.first9Darts ? Math.round((w.first9Punkte / w.first9Darts) * 300) / 100 : null;
}

/** Anteil der Checkout-Darts, die trafen, in ganzen Prozent. */
export function checkoutQuote(w: WurfStats): number | null {
  return w.checkoutDarts ? Math.round((w.checkouts / w.checkoutDarts) * 100) : null;
}

/** Quote eines Spiels mit Treffern und Versuchen, z. B. "33 % (1/3)". null ohne Dart auf ein Finish. */
export function checkoutText(s: DartsStats | undefined): string | null {
  const w = s?.wuerfe;
  return w?.checkoutDarts ? `${checkoutQuote(w)}\u00a0%\u00a0(${w.checkouts}/${w.checkoutDarts})` : null;
}

/** Ab so vielen Checkout-Darts zählt die Quote für die Bestenliste, sonst führt ein Glückstreffer. */
export const QUOTE_AB = 3;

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
  /** Zusammengerechnete Werte vom Scoreboard. */
  wuerfe: WurfStats | null;
}

/** Sammelt die eingetragenen Statistiken aller Spiele pro Spieler. */
export function dartsStatistik(t: Turnier): StatistikZeile[] {
  const zeilen = new Map<string, StatistikZeile & { summe: number; spielWuerfe: (WurfStats | undefined)[] }>();
  const zeile = (id: string) => {
    let z = zeilen.get(id);
    if (!z) {
      z = { teamId: id, spieleMitAverage: 0, average: null, besterAverage: null, hundertachtzig: 0, highFinish: null, finishes: [], wuerfe: null, summe: 0, spielWuerfe: [] };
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
      z.spielWuerfe.push(s!.wuerfe);
      z.hundertachtzig += s!.hundertachtzig ?? 0;
      for (const f of finishesVon(s)) {
        z.finishes.push(f);
        z.highFinish = Math.max(z.highFinish ?? 0, f);
      }
    }
  }
  return [...zeilen.values()].map(({ summe, spielWuerfe, ...z }) => ({
    ...z,
    wuerfe: summiereWuerfe(spielWuerfe),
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
  /** Nur mit Werten vom Scoreboard. */
  first9: WurfZeile[];
  checkout: WurfZeile[];
  bestesLeg: WurfZeile[];
  /** Hohe Aufnahmen je Spieler, leer ohne Werte vom Scoreboard. */
  aufnahmen: AufnahmenZeile[];
}

/** Jede Aufnahme zählt nur in ihrer höchsten Stufe: 60 bis 99, 100 bis 139, 140 bis 179, 180. */
export interface AufnahmenZeile {
  teamId: string;
  /** null, wenn für den Spieler nur 180er von Hand eingetragen sind. */
  ab60: number | null;
  ab100: number | null;
  ab140: number | null;
  hundertachtzig: number;
}

export interface WurfZeile {
  teamId: string;
  wert: number;
  wuerfe: WurfStats;
}

export function bestenlisten(t: Turnier): Bestenlisten {
  const z = dartsStatistik(t);
  const name = (id: string) => t.teams.find((x) => x.id === id)?.name ?? "";
  const nachName = (a: StatistikZeile, b: StatistikZeile) => name(a.teamId).localeCompare(name(b.teamId), "de");
  const nachWurf = (fn: (w: WurfStats) => number | null, aufsteigend = false): WurfZeile[] =>
    z
      .flatMap((x) => {
        const wert = x.wuerfe && fn(x.wuerfe);
        return wert === null ? [] : [{ teamId: x.teamId, wert, wuerfe: x.wuerfe! }];
      })
      .sort(
        (a, b) =>
          (aufsteigend ? a.wert - b.wert : b.wert - a.wert) || name(a.teamId).localeCompare(name(b.teamId), "de"),
      );
  return {
    first9: nachWurf(first9),
    checkout: nachWurf((w) => (w.checkoutDarts >= QUOTE_AB ? checkoutQuote(w) : null)),
    bestesLeg: nachWurf((w) => w.bestesLeg, true),
    aufnahmen: z.some((x) => x.wuerfe)
      ? z
          .filter((x) => x.wuerfe || x.hundertachtzig > 0)
          .map((x) => ({
            teamId: x.teamId,
            ab60: x.wuerfe?.ab60 ?? null,
            ab100: x.wuerfe?.ab100 ?? null,
            ab140: x.wuerfe?.ab140 ?? null,
            hundertachtzig: x.hundertachtzig,
          }))
          .sort(
            (a, b) =>
              b.hundertachtzig - a.hundertachtzig ||
              (b.ab140 ?? 0) - (a.ab140 ?? 0) ||
              (b.ab100 ?? 0) - (a.ab100 ?? 0) ||
              (b.ab60 ?? 0) - (a.ab60 ?? 0) ||
              name(a.teamId).localeCompare(name(b.teamId), "de"),
          )
      : [],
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
