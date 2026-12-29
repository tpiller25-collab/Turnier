import { hatErgebnis } from "./auswertung";
import type { DartsModus, DartsStats, LiveStand, Spiel, Turnier, WurfStats } from "./types";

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
  /**
   * Bei Single Out beendet nur ein Single das Leg, Double und Triple sind überworfen.
   * Fehlt bei Spielen, die vor dieser Regel begonnen haben: Dort zählt weiter jedes Feld,
   * sonst würde das Nachspielen schon gewonnene Legs wieder aberkennen.
   */
  nurSingle?: boolean;
  darts: Dart[];
}

export interface Werte extends WurfStats {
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

/** Schlüssel eines Felds für die Zählung: "S20", "D25" (Bullseye) oder "0" (daneben). */
const feldSchluessel = (d: Dart) => (d.feld === 0 ? "0" : `${"SDT"[d.mal - 1]}${d.feld}`);

export function feldText(schluessel: string): string {
  if (schluessel === "0") return "Daneben";
  if (schluessel === "D25") return "Bullseye";
  if (schluessel === "S25") return "25";
  const art = { S: "Single", D: "Double", T: "Triple" }[schluessel[0]];
  return `${art} ${schluessel.slice(1)}`;
}

/** Ob ein einziger Dart von diesem Rest aus das Leg beenden kann. */
export function einDartFinish(rest: number, doubleOut: boolean, nurSingle = false): boolean {
  if (!doubleOut && nurSingle) return (rest >= 1 && rest <= 20) || rest === 25;
  const double = rest === 50 || (rest >= 2 && rest <= 40 && rest % 2 === 0);
  if (doubleOut) return double;
  return double || (rest >= 1 && rest <= 20) || rest === 25 || (rest <= 60 && rest > 0 && rest % 3 === 0);
}

function leereWerte(): Werte {
  return {
    darts: 0,
    punkte: 0,
    first9Darts: 0,
    first9Punkte: 0,
    ab60: 0,
    ab100: 0,
    ab140: 0,
    hoechsteAufnahme: 0,
    checkoutDarts: 0,
    checkouts: 0,
    bestesLeg: null,
    triple: 0,
    triple20: 0,
    bull: 0,
    daneben: 0,
    felder: {},
    hundertachtzig: 0,
    finishes: [],
  };
}

/** Spielt alle Darts nach. Rückgängig heißt einfach: letzten Dart weglassen und neu rechnen. */
export function boardStand(sp: BoardSpiel): BoardStand {
  const start = sp.modus.startPunkte ?? 501;
  const doubleOut = sp.modus.out !== "single";
  const aufSaetze = sp.modus.einheit === "saetze";

  const s: BoardStand = {
    rest: { heim: start, gast: start },
    legs: { heim: 0, gast: 0 },
    saetze: { heim: 0, gast: 0 },
    amZug: sp.starter,
    beginntLeg: sp.starter,
    aufnahme: [],
    letzte: { heim: null, gast: null },
    werte: { heim: leereWerte(), gast: leereWerte() },
    ereignis: null,
    sieger: null,
  };
  let beginntSatz = sp.starter;
  let legDarts: Record<Seite, number> = { heim: 0, gast: 0 };

  for (const d of sp.darts) {
    if (s.sieger) break;
    const seite = s.amZug;
    const w = s.werte[seite];
    s.ereignis = null;
    s.aufnahme.push(d);
    if (einDartFinish(s.rest[seite], doubleOut, sp.nurSingle)) w.checkoutDarts++;
    const feld = feldSchluessel(d);
    w.felder![feld] = (w.felder![feld] ?? 0) + 1;
    if (d.feld === 0) w.daneben++;
    if (d.feld === 25) w.bull++;
    if (d.mal === 3) w.triple++;
    if (d.mal === 3 && d.feld === 20) w.triple20++;
    const rest = s.rest[seite] - wert(d);
    const aus = rest === 0 && (doubleOut ? d.mal === 2 : !sp.nurSingle || d.mal === 1);
    const ueberworfen = !aus && rest < (doubleOut ? 2 : 1);
    s.rest[seite] = rest;
    if (!aus && !ueberworfen && s.aufnahme.length < 3) continue;

    // Aufnahme zu Ende
    const geworfen = s.aufnahme.reduce((n, x) => n + wert(x), 0);
    const punkte = ueberworfen ? 0 : geworfen;
    w.punkte += punkte;
    w.darts += s.aufnahme.length;
    if (legDarts[seite] < 9) {
      w.first9Punkte += punkte;
      w.first9Darts += s.aufnahme.length;
    }
    legDarts[seite] += s.aufnahme.length;
    w.hoechsteAufnahme = Math.max(w.hoechsteAufnahme, punkte);
    if (punkte === 180) w.hundertachtzig++;
    else if (punkte >= 140) w.ab140++;
    else if (punkte >= 100) w.ab100++;
    else if (punkte >= 60) w.ab60++;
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
    w.checkouts++;
    w.bestesLeg = Math.min(w.bestesLeg ?? Infinity, legDarts[seite]);
    legDarts = { heim: 0, gast: 0 };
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
export function average(w: Pick<WurfStats, "punkte" | "darts">): number | null {
  return w.darts ? Math.round((w.punkte / w.darts) * 300) / 100 : null;
}

function alsStats(w: Werte): DartsStats {
  const { hundertachtzig, finishes: alle, ...wuerfe } = w;
  const finishes = [...alle].sort((a, b) => b - a);
  return { average: average(w), hundertachtzig, finishes, highFinish: finishes[0] ?? null, wuerfe };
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

/** Zwischenstand für die Live-Ansicht. Ändert sich nur mit jeder Aufnahme, nicht mit jedem Dart. */
export function liveStand(sp: BoardSpiel, geraet: string): LiveStand {
  const s = boardStand(sp);
  const rest = { ...s.rest };
  rest[s.amZug] += s.aufnahme.reduce((n, d) => n + wert(d), 0);
  const punkte = { restHeim: rest.heim, restGast: rest.gast, amZug: s.amZug };
  return sp.modus.einheit === "saetze"
    ? { geraet, heim: s.saetze.heim, gast: s.saetze.gast, legsHeim: s.legs.heim, legsGast: s.legs.gast, ...punkte }
    : { geraet, heim: s.legs.heim, gast: s.legs.gast, ...punkte };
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
