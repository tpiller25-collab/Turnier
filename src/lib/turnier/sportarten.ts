import type { Sportart } from "./types";

export interface SportRegeln {
  name: string;
  emoji: string;
  /** Einheit des Ergebnisses: Tore, Punkte oder Sätze. */
  einheit: string;
  einheitKurz: string;
  unentschiedenMoeglich: boolean;
  /** Bezeichnung für die Entscheidung bei Gleichstand im K.-o.-Spiel. */
  entscheidung: string | null;
  punkteSieg: number;
  punkteUnentschieden: number;
  punkteNiederlage: number;
  spielMinuten: number;
  pauseMinuten: number;
  /** Wer gegeneinander antritt: Teams oder einzelne Spieler. */
  teilnehmer: { einzahl: string; mehrzahl: string };
  /** Wo gespielt wird: Spielfeld, Board ... */
  ort: { einzahl: string; mehrzahl: string };
  /** Nur Darts: so viele Legs braucht man zum Sieg (Standard, im Turnier änderbar). */
  legsZumSieg?: number;
}

const TEAMS = { einzahl: "Team", mehrzahl: "Teams" };
const FELD = { einzahl: "Feld", mehrzahl: "Felder" };

export const SPORTARTEN: Record<Sportart, SportRegeln> = {
  fussball: {
    name: "Fußball",
    emoji: "⚽",
    einheit: "Tore",
    einheitKurz: "Tore",
    unentschiedenMoeglich: true,
    entscheidung: "Elfmeterschießen",
    punkteSieg: 3,
    punkteUnentschieden: 1,
    punkteNiederlage: 0,
    spielMinuten: 12,
    pauseMinuten: 3,
    teilnehmer: TEAMS,
    ort: FELD,
  },
  handball: {
    name: "Handball",
    emoji: "🤾",
    einheit: "Tore",
    einheitKurz: "Tore",
    unentschiedenMoeglich: true,
    entscheidung: "7m-Werfen",
    punkteSieg: 2,
    punkteUnentschieden: 1,
    punkteNiederlage: 0,
    spielMinuten: 15,
    pauseMinuten: 5,
    teilnehmer: TEAMS,
    ort: FELD,
  },
  basketball: {
    name: "Basketball",
    emoji: "🏀",
    einheit: "Punkte",
    einheitKurz: "Pkt.",
    unentschiedenMoeglich: false,
    entscheidung: null,
    punkteSieg: 2,
    punkteUnentschieden: 1,
    punkteNiederlage: 0,
    spielMinuten: 20,
    pauseMinuten: 5,
    teilnehmer: TEAMS,
    ort: FELD,
  },
  volleyball: {
    name: "Volleyball",
    emoji: "🏐",
    einheit: "Sätze",
    einheitKurz: "Sätze",
    unentschiedenMoeglich: false,
    entscheidung: null,
    punkteSieg: 2,
    punkteUnentschieden: 1,
    punkteNiederlage: 0,
    spielMinuten: 25,
    pauseMinuten: 5,
    teilnehmer: TEAMS,
    ort: FELD,
  },
  darts: {
    name: "Darts",
    emoji: "🎯",
    einheit: "Legs",
    einheitKurz: "Legs",
    unentschiedenMoeglich: false,
    entscheidung: null,
    punkteSieg: 2,
    punkteUnentschieden: 1,
    punkteNiederlage: 0,
    spielMinuten: 15,
    pauseMinuten: 2,
    teilnehmer: { einzahl: "Spieler", mehrzahl: "Spieler" },
    ort: { einzahl: "Board", mehrzahl: "Boards" },
    legsZumSieg: 3,
  },
};

export const SPORTART_LISTE = Object.keys(SPORTARTEN) as Sportart[];

/** Regeln samt Legs-Modus des konkreten Turniers. */
export function legsZumSieg(t: { sportart: Sportart; einstellungen: { legsZumSieg?: number } }): number | null {
  const r = SPORTARTEN[t.sportart];
  if (r.legsZumSieg === undefined) return null;
  return t.einstellungen.legsZumSieg ?? r.legsZumSieg;
}

/** "Best of 5 Legs" für 3 Legs zum Sieg. */
export function bestOfText(legs: number): string {
  return `Best of ${legs * 2 - 1} Legs`;
}

/**
 * Prüft ein eingetragenes Ergebnis. Bei Darts muss genau einer die nötigen Legs
 * erreicht haben, der andere weniger. Liefert eine Fehlermeldung oder null.
 */
export function pruefeErgebnis(
  t: { sportart: Sportart; einstellungen: { legsZumSieg?: number } },
  heim: number,
  gast: number,
): string | null {
  const legs = legsZumSieg(t);
  if (legs === null) return null;
  const sieger = Math.max(heim, gast);
  const verlierer = Math.min(heim, gast);
  if (sieger !== legs || verlierer >= legs)
    return `${bestOfText(legs)}: Der Sieger braucht genau ${legs} Legs, z. B. ${legs}:${legs - 1}.`;
  return null;
}
