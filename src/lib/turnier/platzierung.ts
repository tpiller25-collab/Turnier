import { anzahlWeiter, hatErgebnis } from "./auswertung";
import { modusFuer, PLATZIERUNG, rundenSchluessel } from "./darts";
import { neueId } from "./generator";
import type { Quelle, Spiel, Turnier } from "./types";

/** "platz3": nur, wenn das Spiel fehlt. "viertelfinale": Verlierer spielen Platz 5 bis 8 aus. "tabelle": wer es nicht in die K.-o.-Runde schafft. */
export type PlatzierungsArt = "platz3" | "viertelfinale" | "tabelle";

export interface PlatzierungsBlock {
  art: PlatzierungsArt;
  von: number;
  bis: number;
  /** So viele Spiele hat der Block. */
  anzahl: number;
  aktiv: boolean;
  /** Schon begonnen oder gespielt: Dann lässt sich der Block nicht mehr entfernen. */
  begonnen: boolean;
}

export function platzierungsSpiele(t: Turnier): Spiel[] {
  return t.spiele.filter((sp) => sp.platz !== undefined).sort((a, b) => a.platz! - b.platz! || a.runde - b.runde);
}

const PLATZ3 = "Spiel um Platz 3";

function runde(t: Turnier, name: string): Spiel[] {
  return t.spiele
    .filter((sp) => sp.phase === "ko" && sp.rundenName === name)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
}

const halbfinale = (t: Turnier) => runde(t, "Halbfinale");

/** Welche Platzierungsspiele in diesem Turnier möglich sind und welche schon eingeplant sind. */
export function platzierungsBloecke(t: Turnier): PlatzierungsBlock[] {
  const bloecke: PlatzierungsBlock[] = [];
  const block = (art: PlatzierungsArt, von: number, bis: number, anzahl: number) => {
    const spiele = platzierungsSpiele(t).filter((sp) => sp.platz! >= von && sp.platz! <= bis);
    bloecke.push({
      art,
      von,
      bis,
      anzahl,
      aktiv: spiele.length > 0,
      begonnen: spiele.some((sp) => hatErgebnis(sp) || !!sp.live),
    });
  };
  if (halbfinale(t).length === 2 && !t.spiele.some((sp) => sp.rundenName === PLATZ3)) block("platz3", 3, 4, 1);
  if (runde(t, "Viertelfinale").length === 4) block("viertelfinale", 5, 8, 4);
  const weiter = anzahlWeiter(t);
  const n = t.teams.length;
  if (t.einstellungen.format === "schweizer" && weiter > 0 && n - weiter >= 2)
    block("tabelle", weiter + 1, n, Math.ceil((n - weiter) / 2));
  return bloecke;
}

/**
 * Plant einen Block ein. Ergebnisse und laufende Spiele bleiben unverändert, das Finale rückt bei Bedarf
 * nach hinten. Mit nurFeld liegen alle Spiele auf diesem Board; Halbfinals und Spiel um Platz 3 weichen aus.
 */
export function planePlatzierung(t: Turnier, art: PlatzierungsArt, nurFeld: number | null = null): Turnier {
  const block = platzierungsBloecke(t).find((b) => b.art === art);
  if (!block || block.aktiv) return t;

  const { spielMinuten, pauseMinuten, felder } = t.einstellungen;
  const takt = Math.max(1, spielMinuten + pauseMinuten) * 60_000;
  const zeit = (sp: Spiel) => new Date(sp.beginn).getTime();
  const belegt = new Set(t.spiele.map((sp) => `${zeit(sp)}:${sp.feld}`));
  if (nurFeld !== null && art !== "platz3") {
    for (const sp of [...halbfinale(t), ...runde(t, PLATZ3)]) {
      if (sp.feld !== nurFeld || hatErgebnis(sp) || sp.live) continue;
      const frei = felder.findIndex((_, f) => f !== nurFeld && !belegt.has(`${zeit(sp)}:${f}`));
      if (frei < 0) continue;
      belegt.delete(`${zeit(sp)}:${sp.feld}`);
      sp.feld = frei;
      belegt.add(`${zeit(sp)}:${frei}`);
    }
  }
  const erlaubt = (f: number) => nurFeld === null || art === "platz3" || f === nurFeld;
  /** Legt das Spiel auf den ersten freien Platz im Zeitplan ab dem Zeitpunkt. */
  const lege = (ab: number, runde: number, platz: number | undefined, rundenName: string, heim: Quelle, gast: Quelle): Spiel => {
    let beginn = ab;
    let feld: number;
    while ((feld = felder.findIndex((_, f) => erlaubt(f) && !belegt.has(`${beginn}:${f}`))) < 0) beginn += takt;
    belegt.add(`${beginn}:${feld}`);
    const sp: Spiel = {
      id: neueId(),
      phase: "ko",
      runde,
      ...(platz !== undefined ? { platz } : {}),
      rundenName,
      position: 1,
      heim,
      gast,
      feld,
      beginn: new Date(beginn).toISOString(),
      toreHeim: null,
      toreGast: null,
    };
    t.spiele.push(sp);
    return sp;
  };

  const verlierer = (sp: Spiel): Quelle => ({ typ: "verlierer", spielId: sp.id });
  const sieger = (sp: Spiel): Quelle => ({ typ: "sieger", spielId: sp.id });
  if (art === "platz3") {
    // Gehört wie bei neuen Turnieren zum K.-o.-Baum, deshalb ohne platz
    const [a, b] = halbfinale(t);
    lege(Math.max(zeit(a), zeit(b)) + takt, a.runde + 1, undefined, PLATZ3, verlierer(a), verlierer(b));
  } else if (art === "viertelfinale") {
    const vf = runde(t, "Viertelfinale");
    const r = vf[0].runde;
    const ab = Math.max(...vf.map(zeit)) + takt;
    const a = lege(ab, r + 1, 5, "Platz 5 bis 8, Spiel 1", verlierer(vf[0]), verlierer(vf[1]));
    const b = lege(ab, r + 1, 5, "Platz 5 bis 8, Spiel 2", verlierer(vf[2]), verlierer(vf[3]));
    const danach = Math.max(zeit(a), zeit(b)) + takt;
    lege(danach, r + 2, 7, "Spiel um Platz 7", verlierer(a), verlierer(b));
    lege(danach, r + 2, 5, "Spiel um Platz 5", sieger(a), sieger(b));
  } else {
    const ko = t.spiele.filter((sp) => sp.phase === "ko" && sp.platz === undefined);
    const gruppeId = t.gruppen[0].id;
    const ab = Math.min(...ko.map(zeit));
    const tabellenplatz = (platz: number): Quelle => ({ typ: "gruppe", gruppeId, platz });
    // Bei ungerader Anzahl spielen die letzten drei: erst die zwei hinteren, der Sieger dann gegen den vorderen
    const drei = (block.bis - block.von) % 2 === 0 ? block.bis - 2 : null;
    let erstes: Spiel | null = null;
    if (drei !== null)
      erstes = lege(
        ab,
        1,
        drei + 1,
        `Platz ${drei} bis ${drei + 2}, Spiel 1`,
        tabellenplatz(drei + 1),
        tabellenplatz(drei + 2),
      );
    for (let platz = block.von; platz < (drei ?? block.bis); platz += 2)
      lege(ab, 1, platz, `Spiel um Platz ${platz}`, tabellenplatz(platz), tabellenplatz(platz + 1));
    // Zuletzt, damit der Sieger des ersten Spiels möglichst eine Pause hat
    if (drei !== null && erstes)
      lege(zeit(erstes) + takt, 2, drei, `Spiel um Platz ${drei}`, tabellenplatz(drei), sieger(erstes));
  }

  // Das Finale bleibt der Abschluss des Turniers
  const finale = t.spiele.find((sp) => sp.phase === "ko" && sp.rundenName === "Finale");
  const letztes = Math.max(...t.spiele.filter((sp) => sp !== finale).map(zeit));
  if (finale && !hatErgebnis(finale) && !finale.live && zeit(finale) <= letztes)
    finale.beginn = new Date(letztes + takt).toISOString();

  if (art === "platz3") return t;
  // Darts: so spielen wie zuletzt in der Gruppenphase bzw. den Schweizer Runden
  const vorher = t.spiele.filter((sp) => sp.phase === "gruppe").sort((a, b) => b.runde - a.runde)[0];
  const modus = vorher && modusFuer(t, rundenSchluessel(t, vorher));
  if (modus && !t.einstellungen.dartsModus?.[PLATZIERUNG])
    t.einstellungen.dartsModus = { ...t.einstellungen.dartsModus, [PLATZIERUNG]: modus };
  return t;
}

/** Plant alles ein, was noch fehlt, damit jeder Platz ausgespielt wird. */
export function planeAllePlatzierungen(t: Turnier, nurFeld: number | null = null): Turnier {
  // Die Tabelle steht zuerst fest, die Verlierer der Viertelfinals kommen danach
  const reihenfolge: PlatzierungsArt[] = ["platz3", "tabelle", "viertelfinale"];
  return reihenfolge.reduce((stand, art) => planePlatzierung(stand, art, nurFeld), t);
}

/** Nimmt einen Block wieder heraus, solange dort noch nichts gespielt wurde. */
export function entfernePlatzierung(t: Turnier, art: PlatzierungsArt): Turnier {
  const block = platzierungsBloecke(t).find((b) => b.art === art);
  if (!block?.aktiv || block.begonnen) return t;
  t.spiele = t.spiele.filter((sp) => sp.platz === undefined || sp.platz < block.von || sp.platz > block.bis);
  return t;
}
