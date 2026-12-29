import { hatErgebnis, teamName } from "./auswertung";
import { bestenlisten, dartsStatistik, summiereWuerfe } from "./statistik";
import type { Turnier, WurfStats } from "./types";

export interface Auszeichnung {
  titel: string;
  icon: string;
  /** Bei Gleichstand mehrere. */
  namen: string[];
  wert: string;
}

export interface TurnierZahlen {
  wuerfe: WurfStats;
  hundertachtzig: number;
  /** Spiele, die am Scoreboard gezählt wurden, und alle gespielten. */
  gezaehlt: number;
  gespielt: number;
  /** Pfeile je Board, meiste zuerst. */
  boards: { name: string; darts: number; spiele: number }[];
  /** Wohin die Pfeile gingen, über alle gezählten Spiele. */
  ziele: { name: string; darts: number }[];
  /** Pfeile, für die das genaue Feld gespeichert ist (nicht bei älteren Spielen). */
  mitFeld: number;
  auszeichnungen: Auszeichnung[];
}

/** Zahlen über das ganze Turnier. null, solange nichts am Scoreboard gezählt wurde. */
export function turnierZahlen(t: Turnier): TurnierZahlen | null {
  const gespielt = t.spiele.filter(hatErgebnis);
  const gezaehlt = gespielt.filter((sp) => sp.statsHeim?.wuerfe || sp.statsGast?.wuerfe);
  const wuerfe = summiereWuerfe(gezaehlt.flatMap((sp) => [sp.statsHeim?.wuerfe, sp.statsGast?.wuerfe]));
  if (!wuerfe?.darts) return null;

  const boards = t.einstellungen.felder
    .map((name, feld) => {
      const hier = gezaehlt.filter((sp) => sp.feld === feld);
      const darts = hier.reduce((n, sp) => n + (sp.statsHeim?.wuerfe?.darts ?? 0) + (sp.statsGast?.wuerfe?.darts ?? 0), 0);
      return { name, darts, spiele: hier.length };
    })
    .filter((b) => b.darts)
    .sort((a, b) => b.darts - a.darts);

  const zeilen = dartsStatistik(t);
  const b = bestenlisten(t);
  const auszeichnungen: Auszeichnung[] = [];
  const zeichneAus = (titel: string, icon: string, liste: { teamId: string; wert: number | null }[], text: (n: number) => string, kleinster = false) => {
    const werte = liste.flatMap((x) => (x.wert ? [x.wert] : []));
    if (!werte.length) return;
    const bester = kleinster ? Math.min(...werte) : Math.max(...werte);
    const namen = liste.filter((x) => x.wert === bester).map((x) => teamName(t, x.teamId) ?? "?");
    auszeichnungen.push({ titel, icon, namen, wert: text(bester) });
  };
  const zahl = (n: number) => n.toLocaleString("de-DE");
  const ausWuerfen = (fn: (w: WurfStats) => number) =>
    zeilen.map((z) => ({ teamId: z.teamId, wert: z.wuerfe && fn(z.wuerfe) }));
  zeichneAus("Bester Average", "🎯", b.average.map((z) => ({ teamId: z.teamId, wert: z.average })), (n) =>
    n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  );
  zeichneAus("Meiste 180er", "💥", zeilen.map((z) => ({ teamId: z.teamId, wert: z.hundertachtzig })), zahl);
  zeichneAus("Höchstes Finish", "🏁", zeilen.map((z) => ({ teamId: z.teamId, wert: z.highFinish })), zahl);
  zeichneAus("Beste Checkout-Quote", "📈", b.checkout, (n) => `${n} %`);
  zeichneAus("Kürzestes Leg", "⚡", b.bestesLeg, (n) => `${n} Pfeile`, true);
  zeichneAus("Meiste Triple 20", "🔥", ausWuerfen((w) => w.triple20), zahl);
  zeichneAus("Meiste Pfeile", "💪", ausWuerfen((w) => w.darts), zahl);
  zeichneAus("Meiste daneben", "🙈", ausWuerfen((w) => w.daneben), zahl);

  // Pfeile der angebrochenen letzten Aufnahme können fehlen, deshalb nie unter null
  const rest = Math.max(0, wuerfe.darts - wuerfe.triple - wuerfe.bull - wuerfe.daneben);
  return {
    wuerfe,
    hundertachtzig: zeilen.reduce((n, z) => n + z.hundertachtzig, 0),
    gezaehlt: gezaehlt.length,
    gespielt: gespielt.length,
    boards,
    ziele: [
      { name: "Triple 20", darts: wuerfe.triple20 },
      { name: "Andere Triple", darts: wuerfe.triple - wuerfe.triple20 },
      { name: "Bull und 25", darts: wuerfe.bull },
      { name: "Single und Double", darts: rest },
      { name: "Daneben", darts: wuerfe.daneben },
    ].sort((x, y) => y.darts - x.darts),
    mitFeld: Object.values(wuerfe.felder ?? {}).reduce((n, x) => n + x, 0),
    auszeichnungen,
  };
}
