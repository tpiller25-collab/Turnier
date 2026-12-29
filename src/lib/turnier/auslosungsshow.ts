import { freilosIn, loeseAuf, teamName } from "./auswertung";
import { schweizerSpalten } from "./schweizer";
import type { ShowRunde, Spiel, Turnier } from "./types";

export interface ShowTeilnehmer {
  id: string;
  name: string;
  /** Bilanz vor der Runde, z. B. "1-0". Nur ab der zweiten Schweizer Runde. */
  bilanz?: string;
}

export interface ShowPaarung {
  id: string;
  seiten: [ShowTeilnehmer, ShowTeilnehmer];
  ort: string;
  beginn: string;
}

export interface Show {
  turnier: string;
  /** "Runde 2" oder "Viertelfinale". */
  titel: string;
  /** Ehrlich dazusagen, wie gepaart wurde: Der Dart deckt auf, er lost nicht selbst. */
  hinweis: string;
  teilnehmer: ShowTeilnehmer[];
  /** In der Reihenfolge, in der sie aufgedeckt werden. */
  paarungen: ShowPaarung[];
  freilose: ShowTeilnehmer[];
  freilosText: string;
}

/** Was die Show zeigt. null, solange die Paarungen der Runde nicht feststehen. */
export function showDaten(t: Turnier, runde: ShowRunde): Show | null {
  const bilanzVon = new Map<string, string>();
  let spiele: Spiel[];
  let freilosIds: string[];
  let titel: string;
  let hinweis: string;

  if (runde === "ko") {
    const ko = t.spiele.filter((sp) => sp.phase === "ko" && sp.platz === undefined);
    const erste = Math.min(...ko.map((sp) => sp.runde));
    spiele = ko.filter((sp) => sp.runde === erste).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    // Mit Freilos steigt man erst in einer späteren Runde ein
    freilosIds = ko
      .filter((sp) => sp.runde > erste)
      .flatMap((sp) => [sp.heim, sp.gast])
      .filter((q) => q.typ === "team" || q.typ === "gruppe")
      .map((q) => loeseAuf(t, q) ?? "");
    titel = spiele[0]?.rundenName ?? "K.-o.-Runde";
    hinweis = t.gruppen.length ? "Gepaart nach Tabellenplatz" : "Wer trifft auf wen?";
  } else {
    const spalte = schweizerSpalten(t).find((s) => s.runde === runde);
    if (!spalte?.ausgelost) return null;
    // Von unten nach oben: Das Spitzenspiel kommt zum Schluss
    spiele = [...spalte.kaesten].reverse().flatMap((k) => [...k.spiele].reverse());
    const frei = freilosIn(t, t.gruppen[0], runde);
    freilosIds = frei ? [frei] : [];
    if (runde > 1) spalte.bilanzVon.forEach((b, id) => bilanzVon.set(id, b));
    titel = `Runde ${runde}`;
    hinweis = runde > 1 ? "Gepaart nach Tabellenstand" : "Wer trifft auf wen?";
  }

  const wer = (id: string | null): ShowTeilnehmer | null => {
    const name = teamName(t, id);
    return id && name ? { id, name, bilanz: bilanzVon.get(id) } : null;
  };
  const paarungen: ShowPaarung[] = [];
  for (const sp of spiele) {
    const heim = wer(loeseAuf(t, sp.heim));
    const gast = wer(loeseAuf(t, sp.gast));
    if (!heim || !gast) return null;
    paarungen.push({ id: sp.id, seiten: [heim, gast], ort: t.einstellungen.felder[sp.feld] ?? "", beginn: sp.beginn });
  }
  const freilose = freilosIds.map(wer);
  if (!paarungen.length || freilose.some((f) => !f)) return null;

  return {
    turnier: t.name,
    titel,
    hinweis,
    // Alphabetisch, damit die Anordnung auf der Scheibe nichts verrät
    teilnehmer: [...paarungen.flatMap((p) => p.seiten), ...(freilose as ShowTeilnehmer[])].sort((a, b) =>
      a.name.localeCompare(b.name, "de"),
    ),
    paarungen,
    freilose: freilose as ShowTeilnehmer[],
    freilosText: runde === "ko" ? "Freilos, direkt eine Runde weiter" : "Freilos, zählt als Sieg",
  };
}

/** Vermerkt die Show im Turnier, damit alle offenen Ansichten sie abspielen. Verändert das Turnier. */
export function starteShow(t: Turnier, runde: ShowRunde): Turnier {
  // Immer später als die vorige, auch wenn die Uhren zweier Geräte auseinanderliegen
  const vorher = t.auslosung ? new Date(t.auslosung.start).getTime() : 0;
  t.auslosung = { start: new Date(Math.max(Date.now(), vorher + 1)).toISOString(), runde };
  return t;
}

export type Phase = { dauer: number } & (
  | { art: "titel" | "freilos" | "ende" }
  /** Die Scheibe dreht sich und bleibt auf dem Gesuchten stehen, dann hält das Bild kurz. */
  | { art: "dreh" | "treffer"; paarung: number; seite: 0 | 1 }
  | { art: "paar"; paarung: number }
);

/** Dauer der Drehung in ms: Beim Gegner dauert es einen Moment länger. */
export const drehDauer = (seite: 0 | 1) => (seite ? 3600 : 3000);

export function ablauf(show: Show): Phase[] {
  const phasen: Phase[] = [{ art: "titel", dauer: 4200 }];
  let uebrig = show.teilnehmer.length;
  show.paarungen.forEach((_, paarung) => {
    for (const seite of [0, 1] as const) {
      // Ist nur noch einer übrig, gibt es nichts mehr zu treffen
      if (uebrig > 1) {
        phasen.push({ art: "dreh", paarung, seite, dauer: drehDauer(seite) });
        phasen.push({ art: "treffer", paarung, seite, dauer: 1100 });
      }
      uebrig--;
    }
    phasen.push({ art: "paar", paarung, dauer: 3400 });
  });
  if (show.freilose.length) phasen.push({ art: "freilos", dauer: 4200 });
  phasen.push({ art: "ende", dauer: 20_000 });
  return phasen;
}

/** Wer vor bzw. während einer Phase noch auf der Scheibe steht. */
export function aufDerScheibe(show: Show, phase: Phase): ShowTeilnehmer[] {
  if (phase.art === "titel") return show.teilnehmer;
  if (!("paarung" in phase)) return show.freilose;
  const weg = new Set(show.paarungen.slice(0, phase.paarung).flatMap((p) => p.seiten.map((s) => s.id)));
  const [heim, gast] = show.paarungen[phase.paarung].seiten;
  if (phase.art === "paar" || phase.seite === 1) weg.add(heim.id);
  if (phase.art === "paar") weg.add(gast.id);
  return show.teilnehmer.filter((x) => !weg.has(x.id));
}
