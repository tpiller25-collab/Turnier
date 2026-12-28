import { hatErgebnis } from "./auswertung";
import type { DartsModus, DartsStats, LiveStand, Spiel, Turnier } from "./types";

export type Seite = "heim" | "gast";

/** Ein geworfener Dart: feld 0 = daneben, 25 = Bull (mal 2 = Bullseye). */
export interface Dart {
  feld: number;
  mal: 1 | 2 | 3;
}

/** Alles, was ein Spiel am Board ausmacht. Der Stand ergibt sich daraus durch Nachspielen. */
export interface BoardSpiel {
  heimId: string;
  gastId: string;
  /** Beim Start festgehalten, damit spätere Änderungen am Turnier das laufende Spiel nicht verschieben. */
  modus: DartsModus;
  starter: Seite;
  darts: Dart[];
}

export interface Werte {
  punkte: number;
  darts: number;
  hundertachtzig: number;
  finishes: number[];
}

export interface Aufnahme {
  darts: Dart[];
  punkte: number;
  ueberworfen: boolean;
}

/** Was der letzte Dart ausgelöst hat, bis zum nächsten Dart. */
export type Ereignis =
  | { typ: "ueberworfen"; seite: Seite }
  | { typ: "leg" | "satz"; seite: Seite; finish: number };

export interface BoardStand {
  rest: Record<Seite, number>;
  /** Legs insgesamt, beim Spiel auf Sätze die Legs im laufenden Satz. */
  legs: Record<Seite, number>;
  saetze: Record<Seite, number>;
  amZug: Seite;
  /** Wer das laufende Leg begonnen hat. */
  beginntLeg: Seite;
  /** Darts der laufenden Aufnahme. */
  aufnahme: Dart[];
  letzte: Record<Seite, Aufnahme | null>;
  werte: Record<Seite, Werte>;
  ereignis: Ereignis | null;
  sieger: Seite | null;
}

export const LEGS_PRO_SATZ = 3;

export const andere = (s: Seite): Seite => (s === "heim" ? "gast" : "heim");
export const wert = (d: Dart) => d.feld * d.mal;

export function dartText(d: Dart): string {
  if (d.feld === 0) return "0";
  if (d.feld === 25) return d.mal === 2 ? "Bull" : "25";
  return `${["", "D", "T"][d.mal - 1]}${d.feld}`;
}

/** Spielt alle Darts nach. Rückgängig heißt einfach: letzten Dart weglassen und neu rechnen. */
export function boardStand(sp: BoardSpiel): BoardStand {
  const start = sp.modus.startPunkte ?? 501;
  const doubleOut = sp.modus.out !== "single";
  const aufSaetze = sp.modus.einheit === "saetze";
  const leer = (): Werte => ({ punkte: 0, darts: 0, hundertachtzig: 0, finishes: [] });

  const s: BoardStand = {
    rest: { heim: start, gast: start },
    legs: { heim: 0, gast: 0 },
    saetze: { heim: 0, gast: 0 },
    amZug: sp.starter,
    beginntLeg: sp.starter,
    aufnahme: [],
    letzte: { heim: null, gast: null },
    werte: { heim: leer(), gast: leer() },
    ereignis: null,
    sieger: null,
  };
  let beginntSatz = sp.starter;

  for (const d of sp.darts) {
    if (s.sieger) break;
    const seite = s.amZug;
    s.ereignis = null;
    s.aufnahme.push(d);
    const rest = s.rest[seite] - wert(d);
    const aus = rest === 0 && (!doubleOut || d.mal === 2);
    const ueberworfen = !aus && rest < (doubleOut ? 2 : 1);
    s.rest[seite] = rest;
    if (!aus && !ueberworfen && s.aufnahme.length < 3) continue;

    // Aufnahme zu Ende
    const geworfen = s.aufnahme.reduce((n, x) => n + wert(x), 0);
    const punkte = ueberworfen ? 0 : geworfen;
    const w = s.werte[seite];
    w.punkte += punkte;
    w.darts += s.aufnahme.length;
    if (punkte === 180) w.hundertachtzig++;
    s.letzte[seite] = { darts: s.aufnahme, punkte, ueberworfen };
    s.aufnahme = [];
    s.amZug = andere(seite);
    if (ueberworfen) {
      s.rest[seite] = rest + geworfen;
      s.ereignis = { typ: "ueberworfen", seite };
    }
    if (!aus) continue;

    // Leg gewonnen
    w.finishes.push(punkte);
    s.legs[seite]++;
    s.ereignis = { typ: "leg", seite, finish: punkte };
    s.beginntLeg = andere(s.beginntLeg);
    if (aufSaetze && s.legs[seite] === LEGS_PRO_SATZ) {
      s.saetze[seite]++;
      s.ereignis = { typ: "satz", seite, finish: punkte };
      beginntSatz = andere(beginntSatz);
      s.beginntLeg = beginntSatz;
    }
    if ((aufSaetze ? s.saetze : s.legs)[seite] === sp.modus.zumSieg) {
      s.sieger = seite;
      break;
    }
    if (s.ereignis.typ === "satz") s.legs = { heim: 0, gast: 0 };
    s.rest = { heim: start, gast: start };
    s.letzte = { heim: null, gast: null };
    s.amZug = s.beginntLeg;
  }
  return s;
}

/** 3-Dart-Average, auf zwei Stellen gerundet. */
export function average(w: Werte): number | null {
  return w.darts ? Math.round((w.punkte / w.darts) * 300) / 100 : null;
}

function alsStats(w: Werte): DartsStats {
  const finishes = [...w.finishes].sort((a, b) => b - a);
  return { average: average(w), hundertachtzig: w.hundertachtzig, finishes, highFinish: finishes[0] ?? null };
}

/** Was ein Board an einem Spiel ändern darf. */
export type BoardDaten = Partial<Pick<Spiel, "toreHeim" | "toreGast" | "statsHeim" | "statsGast" | "live" | "feld">>;

/** Ergebnis und Statistik eines fertig gespielten Spiels. */
export function boardErgebnis(sp: BoardSpiel): BoardDaten {
  const s = boardStand(sp);
  const zahl = sp.modus.einheit === "saetze" ? s.saetze : s.legs;
  return {
    toreHeim: zahl.heim,
    toreGast: zahl.gast,
    statsHeim: alsStats(s.werte.heim),
    statsGast: alsStats(s.werte.gast),
    live: null,
  };
}

/** Zwischenstand für die Live-Ansicht. */
export function liveStand(sp: BoardSpiel, geraet: string): LiveStand {
  const s = boardStand(sp);
  return sp.modus.einheit === "saetze"
    ? { geraet, heim: s.saetze.heim, gast: s.saetze.gast, legsHeim: s.legs.heim, legsGast: s.legs.gast }
    : { geraet, heim: s.legs.heim, gast: s.legs.gast };
}

/** "1:0", bei Sätzen mit den Legs des laufenden Satzes: "1:0 (2:1)". */
export function liveText(l: LiveStand): string {
  return `${l.heim}:${l.gast}${l.legsHeim !== undefined ? ` (${l.legsHeim}:${l.legsGast})` : ""}`;
}

/**
 * Trägt Daten vom Board in ein Spiel ein. Gleiche Regeln wie board_schreiben in Supabase:
 * Ein schon eingetragenes Ergebnis bleibt stehen.
 */
export function boardEintragen(t: Turnier, spielId: string, daten: BoardDaten): Turnier {
  const sp = t.spiele.find((x) => x.id === spielId);
  if (!sp) throw new Error("Dieses Spiel gibt es nicht mehr");
  if (hatErgebnis(sp)) {
    if (daten.toreHeim != null && (daten.toreHeim !== sp.toreHeim || daten.toreGast !== sp.toreGast))
      throw new Error("Für dieses Spiel ist schon ein anderes Ergebnis eingetragen");
    return t;
  }
  Object.assign(sp, daten);
  return t;
}
