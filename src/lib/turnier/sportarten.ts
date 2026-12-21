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
}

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
  },
};

export const SPORTART_LISTE = Object.keys(SPORTARTEN) as Sportart[];
