import { freilosIn, gruppenSpiele, hatErgebnis, rundeAusgelost, tabelle } from "./auswertung";
import { SPORTARTEN } from "./sportarten";
import type { Gruppe, Spiel, Turnier } from "./types";

export interface Auslosung {
  paare: [string, string][];
  /** Wer in dieser Runde aussetzt (nur bei ungerader Anzahl). Zählt als Sieg. */
  freilos: string | null;
}

/**
 * So viele Runden sind höchstens möglich. Bis zu dieser Grenze gibt es immer eine Auslosung
 * ohne Wiederholung: Jeder hat noch mindestens die Hälfte aller anderen als mögliche Gegner.
 */
export function maxSchweizerRunden(anzahl: number): number {
  return Math.max(1, Math.ceil(anzahl / 2));
}

const schluessel = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/**
 * Paart Teilnehmer nach Tabellenstand: Punktgleiche treffen aufeinander (obere gegen untere
 * Hälfte), niemand spielt zweimal gegen denselben. Bei ungerader Anzahl bekommt der
 * Letztplatzierte, der noch kein Freilos hatte, das Freilos.
 */
export function paare(
  rangliste: { id: string; punkte: number }[],
  gespielt: Set<string>,
  hatteFreilos: Set<string>,
): Auslosung | null {
  const suche = (rest: { id: string; punkte: number }[]): [string, string][] | null => {
    if (!rest.length) return [];
    const [erster, ...andere] = rest;
    const gleiche = andere.filter((x) => x.punkte === erster.punkte).length + 1;
    const wunsch = Math.max(0, Math.floor(gleiche / 2) - 1);
    const kandidaten = andere
      .map((x, i) => ({ x, abstand: Math.abs(erster.punkte - x.punkte), versatz: Math.abs(i - wunsch) }))
      .filter(({ x }) => !gespielt.has(schluessel(erster.id, x.id)))
      .sort((a, b) => a.abstand - b.abstand || a.versatz - b.versatz);
    for (const { x } of kandidaten) {
      const weitere = suche(andere.filter((y) => y !== x));
      if (weitere) return [[erster.id, x.id], ...weitere];
    }
    return null;
  };

  if (rangliste.length % 2 === 0) {
    const ergebnis = suche(rangliste);
    return ergebnis && { paare: ergebnis, freilos: null };
  }
  for (const frei of [...rangliste].reverse()) {
    if (hatteFreilos.has(frei.id)) continue;
    const ergebnis = suche(rangliste.filter((x) => x !== frei));
    if (ergebnis) return { paare: ergebnis, freilos: frei.id };
  }
  return null;
}

function rundenSpiele(t: Turnier, g: Gruppe, runde: number): Spiel[] {
  return gruppenSpiele(t, g.id)
    .filter((sp) => sp.runde === runde)
    .sort((a, b) => a.beginn.localeCompare(b.beginn) || a.feld - b.feld);
}

function teamIds(sp: Spiel): string[] {
  return [sp.heim, sp.gast].flatMap((q) => (q.typ === "team" ? [q.teamId] : []));
}

/** Berechnet die Auslosung einer Runde aus dem Stand nach der Runde davor. */
export function berechneAuslosung(t: Turnier, runde: number): Auslosung | null {
  const g = t.gruppen[0];
  const gespielt = new Set<string>();
  const hatteFreilos = new Set<string>();
  for (let r = 1; r < runde; r++) {
    for (const sp of rundenSpiele(t, g, r)) {
      const [a, b] = teamIds(sp);
      if (a && b) gespielt.add(schluessel(a, b));
    }
    const frei = freilosIn(t, g, r);
    if (frei) hatteFreilos.add(frei);
  }
  // Runde 1 folgt der Reihenfolge der Eingabe bzw. der Zufallsauslosung
  const rangliste =
    runde === 1
      ? g.teamIds.map((id) => ({ id, punkte: 0 }))
      : tabelle(t, g.id, runde - 1).map((z) => ({ id: z.teamId, punkte: z.punkte }));
  return paare(rangliste, gespielt, hatteFreilos);
}

export interface SchweizerStand {
  /** Zuletzt ausgeloste Runde. */
  runde: number;
  runden: number;
  /** Offene Spiele in der zuletzt ausgelosten Runde und davor. */
  offen: number;
  /** Runde, die jetzt ausgelost werden kann. */
  auslosbar: number | null;
  /** Ausgeloste Runde, deren Paarungen nach einer Ergebniskorrektur nicht mehr passen. */
  veraltet: number | null;
}

export function schweizerStand(t: Turnier): SchweizerStand | null {
  const g = t.gruppen[0];
  if (t.einstellungen.format !== "schweizer" || !g) return null;
  const spiele = gruppenSpiele(t, g.id);
  const runden = Math.max(0, ...spiele.map((sp) => sp.runde));
  let runde = 0;
  while (runde < runden && rundeAusgelost(t, g, runde + 1)) runde++;
  const offen = spiele.filter((sp) => sp.runde <= runde && !hatErgebnis(sp)).length;

  let veraltet: number | null = null;
  const aktuelle = rundenSpiele(t, g, runde);
  const vorherFertig = spiele.every((sp) => sp.runde >= runde || hatErgebnis(sp));
  if (runde > 1 && vorherFertig && !aktuelle.some(hatErgebnis)) {
    const neu = berechneAuslosung(t, runde);
    const ist = new Set(aktuelle.map((sp) => schluessel(...(teamIds(sp) as [string, string]))));
    if (neu && neu.paare.some(([a, b]) => !ist.has(schluessel(a, b)))) veraltet = runde;
  }
  return { runde, runden, offen, auslosbar: offen === 0 && runde < runden ? runde + 1 : null, veraltet };
}

/** Trägt die Paarungen einer Runde in die vorbereiteten Spiele ein. Verändert das Turnier. */
export function loseRundeAus(t: Turnier, runde: number): Turnier {
  const g = t.gruppen[0];
  const auslosung = berechneAuslosung(t, runde);
  if (!auslosung) return t;

  const vorher = gruppenSpiele(t, g.id).filter((sp) => sp.runde < runde);
  // Wer zuletzt früh dran war, spielt zuerst: so hat jeder möglichst eine Pause
  const zuletzt = (id: string) =>
    vorher.filter((sp) => sp.runde === runde - 1 && teamIds(sp).includes(id)).map((sp) => sp.beginn)[0] ?? "";
  const spaeter = ([a, b]: [string, string]) => (zuletzt(a) > zuletzt(b) ? zuletzt(a) : zuletzt(b));
  const sortiert = [...auslosung.paare].sort((x, y) => spaeter(x).localeCompare(spaeter(y)));

  const heimspiele = (id: string) =>
    vorher.filter((sp) => sp.heim.typ === "team" && sp.heim.teamId === id).length;
  rundenSpiele(t, g, runde).forEach((sp, i) => {
    const [a, b] = sortiert[i];
    const [heim, gast] = heimspiele(a) <= heimspiele(b) ? [a, b] : [b, a];
    sp.heim = { typ: "team", teamId: heim };
    sp.gast = { typ: "team", teamId: gast };
    delete sp.live;
  });
  return t;
}

export interface Bilanz {
  siege: number;
  unentschieden: number;
  niederlagen: number;
}

/** Kasten im Schweizer Baum: alle Spiele von Teilnehmern mit derselben Bilanz vor der Runde. */
export interface BilanzKasten {
  schluessel: string;
  /** "1-0", mit Unentschieden "1-1-0". */
  titel: string;
  bilanz: Bilanz;
  /** Leer, solange die Runde nicht ausgelost ist. */
  spiele: Spiel[];
  freilos: string | null;
}

export interface SchweizerSpalte {
  runde: number;
  ausgelost: boolean;
  kaesten: BilanzKasten[];
  /** Bilanz jedes Teilnehmers vor dieser Runde, z. B. "1-0". */
  bilanzVon: Map<string, string>;
}

export function bilanzText(b: Bilanz): string {
  return b.unentschieden ? `${b.siege}-${b.unentschieden}-${b.niederlagen}` : `${b.siege}-${b.niederlagen}`;
}

/**
 * Schweizer Runden als Spalten mit Kästen nach Bilanz (0-0, 1-0, 0-1 ...). Treffen verschiedene
 * Bilanzen aufeinander, steht das Spiel im Kasten der besseren.
 */
export function schweizerSpalten(t: Turnier): SchweizerSpalte[] {
  const g = t.gruppen[0];
  const stand = schweizerStand(t);
  if (!g || !stand) return [];
  const remisMoeglich = SPORTARTEN[t.sportart].unentschiedenMoeglich;
  return Array.from({ length: stand.runden }, (_, i) => {
    const runde = i + 1;
    const ausgelost = runde <= stand.runde;
    const kaesten = new Map<string, BilanzKasten>();
    const kasten = (bilanz: Bilanz) => {
      const titel = bilanzText(bilanz);
      let k = kaesten.get(titel);
      if (!k) {
        k = { schluessel: `${runde}:${titel}`, titel, bilanz, spiele: [], freilos: null };
        kaesten.set(titel, k);
      }
      return k;
    };
    const vorher = new Map(tabelle(t, g.id, runde - 1).map((z) => [z.teamId, z]));
    const bilanzVon = new Map([...vorher].map(([id, z]) => [id, bilanzText(z)]));
    if (ausgelost) {
      for (const sp of rundenSpiele(t, g, runde)) {
        const [a, b] = teamIds(sp).map((id) => vorher.get(id)!);
        kasten(a.punkte >= b.punkte ? a : b).spiele.push(sp);
      }
      const frei = freilosIn(t, g, runde);
      if (frei) kasten(vorher.get(frei)!).freilos = frei;
    } else if (!remisMoeglich) {
      for (let siege = i; siege >= 0; siege--) kasten({ siege, unentschieden: 0, niederlagen: i - siege });
    }
    const p = t.einstellungen;
    const punkte = (b: Bilanz) =>
      b.siege * p.punkteSieg + b.unentschieden * p.punkteUnentschieden + b.niederlagen * p.punkteNiederlage;
    return {
      runde,
      ausgelost,
      bilanzVon,
      kaesten: [...kaesten.values()].sort(
        (a, b) => punkte(b.bilanz) - punkte(a.bilanz) || b.bilanz.siege - a.bilanz.siege,
      ),
    };
  });
}

/** Ob man von einer Bilanz mit genau einem Spiel zur anderen kommt. */
export function folgtAuf(vorher: Bilanz, nachher: Bilanz): boolean {
  const d = [
    nachher.siege - vorher.siege,
    nachher.unentschieden - vorher.unentschieden,
    nachher.niederlagen - vorher.niederlagen,
  ];
  return d.every((x) => x >= 0) && d[0] + d[1] + d[2] === 1;
}
