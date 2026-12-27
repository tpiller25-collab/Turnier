import { loseRundeAus, maxSchweizerRunden } from "./schweizer";
import { SPORTARTEN } from "./sportarten";
import type {
  Einstellungen,
  Gruppe,
  Quelle,
  Spiel,
  Sportart,
  Team,
  Turnier,
} from "./types";

export function neueId(): string {
  return crypto.randomUUID();
}

export interface TurnierEingabe {
  name: string;
  sportart: Sportart;
  teamNamen: string[];
  einstellungen: Einstellungen;
  /** Teams vor der Gruppeneinteilung zufällig mischen. */
  auslosen?: boolean;
}

/** Prüft die Eingabe und liefert Fehlermeldungen auf Deutsch. */
export function pruefeEingabe(e: TurnierEingabe): string[] {
  const fehler: string[] = [];
  const s = e.einstellungen;
  const namen = e.teamNamen.map((n) => n.trim()).filter(Boolean);
  const r = SPORTARTEN[e.sportart];
  const wer = r.teilnehmer.mehrzahl;
  const ein = r.teilnehmer.einzahl;
  if (!e.name.trim()) fehler.push("Bitte gib dem Turnier einen Namen.");
  if (namen.length < 2) fehler.push(`Es braucht mindestens 2 ${wer}.`);
  const doppelt = namen.filter((n, i) => namen.indexOf(n) !== i);
  if (doppelt.length)
    fehler.push(`Doppelte Namen: ${[...new Set(doppelt)].join(", ")}`);
  if (s.felder.length < 1) fehler.push(`Es braucht mindestens ein ${r.ort.einzahl}.`);
  if (s.dartsModus && Object.values(s.dartsModus).some((m) => !(m.zumSieg >= 1)))
    fehler.push("Jede Runde braucht mindestens 1 Leg bzw. Satz zum Sieg.");
  if (s.spielMinuten < 1) fehler.push("Die Spielzeit muss mindestens 1 Minute sein.");
  if (s.format === "schweizer") {
    const max = maxSchweizerRunden(namen.length);
    const runden = s.schweizerRunden ?? 0;
    if (runden < 1) fehler.push("Es braucht mindestens eine Runde.");
    else if (runden > max)
      fehler.push(`Mit ${namen.length} ${wer} sind höchstens ${max} Schweizer Runden möglich.`);
    if (s.weiterProGruppe === 1)
      fehler.push(`Für die K.-o.-Runde müssen mindestens 2 ${wer} weiterkommen (oder 0 für keine K.-o.-Runde).`);
    else if (s.weiterProGruppe > namen.length)
      fehler.push(`Es können höchstens ${namen.length} ${wer} weiterkommen.`);
  } else if (s.format !== "ko") {
    if (s.gruppenAnzahl < 1) fehler.push("Es braucht mindestens eine Gruppe.");
    else if (namen.length < s.gruppenAnzahl * 2)
      fehler.push(
        `Für ${s.gruppenAnzahl} Gruppen braucht es mindestens ${s.gruppenAnzahl * 2} ${wer}.`,
      );
  }
  if (s.format === "gruppen_ko") {
    const kleinsteGruppe = Math.floor(namen.length / Math.max(1, s.gruppenAnzahl));
    if (s.weiterProGruppe < 1)
      fehler.push(`Mindestens ein ${ein} pro Gruppe muss weiterkommen.`);
    else if (s.weiterProGruppe > kleinsteGruppe)
      fehler.push(
        `Pro Gruppe können höchstens ${kleinsteGruppe} ${wer} weiterkommen.`,
      );
    else if (s.weiterProGruppe * s.gruppenAnzahl < 2)
      fehler.push(`Für die K.-o.-Runde müssen insgesamt mindestens 2 ${wer} weiterkommen.`);
  }
  return fehler;
}

export function erstelleTurnier(e: TurnierEingabe): Turnier {
  const jetzt = new Date().toISOString();
  let namen = e.teamNamen.map((n) => n.trim()).filter(Boolean);
  if (e.auslosen) namen = mischen(namen);
  const teams: Team[] = namen.map((name) => ({ id: neueId(), name }));
  const s = e.einstellungen;

  const gruppen: Gruppe[] = [];
  if (s.format === "schweizer") {
    gruppen.push({ id: neueId(), name: "Tabelle", teamIds: teams.map((t) => t.id) });
  } else if (s.format !== "ko") {
    for (let g = 0; g < s.gruppenAnzahl; g++) {
      gruppen.push({ id: neueId(), name: gruppenName(g), teamIds: [] });
    }
    teams.forEach((t, i) => gruppen[i % gruppen.length].teamIds.push(t.id));
  }

  const turnier: Turnier = {
    id: neueId(),
    name: e.name.trim(),
    sportart: e.sportart,
    erstelltAm: jetzt,
    geaendertAm: jetzt,
    teams,
    gruppen,
    spiele: [],
    einstellungen: { ...s },
  };
  turnier.spiele = erstelleSpielplan(turnier);
  return turnier;
}

/** Erstellt alle Spiele (Gruppen und K.-o.) samt Feld und Uhrzeit neu. */
export function erstelleSpielplan(t: Turnier): Spiel[] {
  const s = t.einstellungen;
  const gruppenSpiele: Spiel[] = [];
  const schweizer = s.format === "schweizer";
  if (schweizer) {
    // Alle Runden mit Uhrzeit vorbereiten, die Paarungen kommen Runde für Runde per Auslosung
    for (let runde = 1; runde <= (s.schweizerRunden ?? 1); runde++) {
      for (let i = 0; i < Math.floor(t.teams.length / 2); i++) {
        const offen: Quelle = { typ: "auslosung", runde };
        gruppenSpiele.push(
          leeresSpiel({ phase: "gruppe", gruppeId: t.gruppen[0].id, runde, heim: offen, gast: offen }),
        );
      }
    }
  }
  for (const g of schweizer ? [] : t.gruppen) {
    jederGegenJeden(g.teamIds).forEach((runde, r) => {
      for (const [heim, gast] of runde) {
        gruppenSpiele.push(
          leeresSpiel({
            phase: "gruppe",
            gruppeId: g.id,
            runde: r + 1,
            heim: { typ: "team", teamId: heim },
            gast: { typ: "team", teamId: gast },
          }),
        );
      }
    });
  }
  // Runden der Gruppen ineinander verschränken: Runde 1 aller Gruppen, dann Runde 2 ...
  const reihenfolge = [...gruppenSpiele].sort(
    (a, b) =>
      a.runde - b.runde ||
      t.gruppen.findIndex((g) => g.id === a.gruppeId) -
        t.gruppen.findIndex((g) => g.id === b.gruppeId),
  );
  const felder = Math.max(1, s.felder.length);
  let slot = 0;
  if (schweizer) {
    // Jede Runde beginnt erst, wenn die vorige fertig ist
    for (const runde of new Set(reihenfolge.map((sp) => sp.runde)))
      slot = verteileAufSlots(reihenfolge.filter((sp) => sp.runde === runde), felder, slot);
  } else {
    slot = verteileAufSlots(reihenfolge, felder, 0);
  }

  let koRunden: Spiel[][] = [];
  if (s.format === "ko") {
    koRunden = erstelleKoBaum(
      t.teams.map((team) => ({ typ: "team", teamId: team.id }) as Quelle),
      s.spielUmPlatz3,
    );
  } else if (s.format === "gruppen_ko" || schweizer) {
    koRunden = erstelleKoBaum(setzliste(t.gruppen, s.weiterProGruppe), s.spielUmPlatz3);
  }
  for (const runde of koRunden) {
    slot = verteileAufSlots(runde, felder, slot);
  }

  const alle = [...reihenfolge, ...koRunden.flat()];
  const start = new Date(s.start).getTime();
  const takt = (s.spielMinuten + s.pauseMinuten) * 60_000;
  for (const spiel of alle) {
    const slotNr = (spiel as SpielMitSlot)._slot ?? 0;
    spiel.beginn = new Date(start + slotNr * takt).toISOString();
    delete (spiel as SpielMitSlot)._slot;
  }
  if (schweizer) return loseRundeAus({ ...t, spiele: alle }, 1).spiele;
  return alle;
}

type SpielMitSlot = Spiel & { _slot?: number };

function leeresSpiel(
  teil: Pick<Spiel, "phase" | "runde" | "heim" | "gast"> & Partial<Spiel>,
): Spiel {
  return {
    id: neueId(),
    feld: 0,
    beginn: "",
    toreHeim: null,
    toreGast: null,
    ...teil,
  };
}

/**
 * Verteilt Spiele auf Zeitslots und Felder. Ein Team spielt nie zweimal im selben Slot,
 * und wenn möglich nicht in zwei Slots direkt hintereinander.
 * Gibt den ersten freien Slot nach dem letzten belegten zurück.
 */
function verteileAufSlots(spiele: Spiel[], felder: number, ersterSlot: number): number {
  const offen = [...spiele];
  let slot = ersterSlot;
  let vorher = new Set<string>();
  while (offen.length) {
    const belegt = new Set<string>();
    const imSlot: Spiel[] = [];
    for (const mitPause of [true, false]) {
      for (let i = 0; i < offen.length && imSlot.length < felder; i++) {
        const sp = offen[i];
        const ids = teamSchluessel(sp);
        if (ids.some((id) => belegt.has(id))) continue;
        if (mitPause && ids.some((id) => vorher.has(id))) continue;
        imSlot.push(sp);
        ids.forEach((id) => belegt.add(id));
        offen.splice(i, 1);
        i--;
      }
    }
    imSlot.forEach((sp, feld) => {
      sp.feld = feld;
      (sp as SpielMitSlot)._slot = slot;
    });
    vorher = belegt;
    slot++;
  }
  return slot;
}

/** Schlüssel, die für Überschneidungen relevant sind (nur bei festen Teams bekannt). */
function teamSchluessel(sp: Spiel): string[] {
  return [sp.heim, sp.gast].flatMap((q) => (q.typ === "team" ? [q.teamId] : []));
}

/** Jeder gegen jeden nach der Kreismethode. Ergibt Runden mit Paarungen. */
export function jederGegenJeden(teamIds: string[]): [string, string][][] {
  const liste: (string | null)[] = [...teamIds];
  if (liste.length < 2) return [];
  if (liste.length % 2 === 1) liste.push(null);
  const n = liste.length;
  const runden: [string, string][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const runde: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = liste[i];
      const b = liste[n - 1 - i];
      if (a && b) runde.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    runden.push(runde);
    // Erstes Element fest, Rest rotieren
    liste.splice(1, 0, liste.pop()!);
  }
  return runden;
}

/** Setzliste für die K.-o.-Runde: alle Gruppenersten, dann alle Zweiten usw. */
export function setzliste(gruppen: Gruppe[], weiter: number): Quelle[] {
  const liste: Quelle[] = [];
  for (let platz = 1; platz <= weiter; platz++) {
    const reihe = platz % 2 === 1 ? gruppen : [...gruppen].reverse();
    for (const g of reihe) liste.push({ typ: "gruppe", gruppeId: g.id, platz });
  }
  return liste;
}

/** Reihenfolge der Setzplätze im Turnierbaum, z. B. 8 → [1,8,4,5,2,7,3,6]. */
export function baumReihenfolge(groesse: number): number[] {
  let order = [1];
  while (order.length < groesse) {
    const n = order.length * 2;
    order = order.flatMap((s) => [s, n + 1 - s]);
  }
  return order;
}

export function rundenName(teilnehmer: number): string {
  switch (teilnehmer) {
    case 2:
      return "Finale";
    case 4:
      return "Halbfinale";
    case 8:
      return "Viertelfinale";
    case 16:
      return "Achtelfinale";
    default:
      return `Runde der letzten ${teilnehmer}`;
  }
}

/**
 * Baut den K.-o.-Baum aus einer Setzliste. Fehlen Teams bis zur nächsten Zweierpotenz,
 * bekommen die besten Setzplätze ein Freilos. Liefert die Spiele je Runde.
 */
export function erstelleKoBaum(setz: Quelle[], spielUmPlatz3: boolean): Spiel[][] {
  if (setz.length < 2) return [];
  let groesse = 1;
  while (groesse < setz.length) groesse *= 2;

  const reihenfolge = baumReihenfolge(groesse);
  const paare: [Quelle | null, Quelle | null][] = [];
  for (let i = 0; i < groesse; i += 2) {
    paare.push([setz[reihenfolge[i] - 1] ?? null, setz[reihenfolge[i + 1] - 1] ?? null]);
  }
  vermeideGruppenDuelle(paare);

  const runden: Spiel[][] = [];
  let teilnehmer: Quelle[] = [];
  let runde = 1;
  const ersteRunde: Spiel[] = [];
  for (const [a, b] of paare) {
    if (a && b) {
      const sp = leeresSpiel({ phase: "ko", runde, heim: a, gast: b });
      ersteRunde.push(sp);
      teilnehmer.push({ typ: "sieger", spielId: sp.id });
    } else {
      teilnehmer.push((a ?? b)!);
    }
  }
  let anzahl = groesse;
  benenne(ersteRunde, rundenName(anzahl));
  if (ersteRunde.length) runden.push(ersteRunde);

  let halbfinale: Spiel[] = ersteRunde;
  while (teilnehmer.length > 1) {
    runde++;
    anzahl /= 2;
    const naechste: Quelle[] = [];
    const spiele: Spiel[] = [];
    for (let i = 0; i < teilnehmer.length; i += 2) {
      const sp = leeresSpiel({ phase: "ko", runde, heim: teilnehmer[i], gast: teilnehmer[i + 1] });
      spiele.push(sp);
      naechste.push({ typ: "sieger", spielId: sp.id });
    }
    benenne(spiele, rundenName(anzahl));
    if (anzahl === 2 && spielUmPlatz3 && halbfinale.length === 2) {
      const platz3 = leeresSpiel({
        phase: "ko",
        runde,
        rundenName: "Spiel um Platz 3",
        position: 1,
        heim: { typ: "verlierer", spielId: halbfinale[0].id },
        gast: { typ: "verlierer", spielId: halbfinale[1].id },
      });
      runden.push([platz3]);
    }
    runden.push(spiele);
    halbfinale = spiele;
    teilnehmer = naechste;
  }
  return runden;
}

function benenne(spiele: Spiel[], name: string) {
  spiele.forEach((sp, i) => {
    sp.rundenName = name;
    sp.position = i + 1;
  });
}

function gleicheGruppe(a: Quelle | null, b: Quelle | null): boolean {
  return !!a && !!b && a.typ === "gruppe" && b.typ === "gruppe" && a.gruppeId === b.gruppeId;
}

/** Tauscht die Gegner in der ersten Runde, damit Teams aus derselben Gruppe sich nicht sofort treffen. */
function vermeideGruppenDuelle(paare: [Quelle | null, Quelle | null][]) {
  for (let i = 0; i < paare.length; i++) {
    if (!gleicheGruppe(paare[i][0], paare[i][1])) continue;
    for (let j = 0; j < paare.length; j++) {
      if (j === i) continue;
      const [a, b] = paare[i];
      const [c, d] = paare[j];
      if (!b || !d) continue;
      if (!gleicheGruppe(a, d) && !gleicheGruppe(c, b)) {
        paare[i][1] = d;
        paare[j][1] = b;
        break;
      }
    }
  }
}

export function gruppenName(index: number): string {
  return String.fromCharCode(65 + index);
}

function mischen<T>(liste: T[]): T[] {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function standardEinstellungen(sportart: Sportart): Einstellungen {
  const r = SPORTARTEN[sportart];
  const start = new Date();
  start.setDate(start.getDate() + 7);
  start.setHours(10, 0, 0, 0);
  return {
    format: "gruppen_ko",
    gruppenAnzahl: 2,
    weiterProGruppe: 2,
    felder: [`${r.ort.einzahl} 1`, `${r.ort.einzahl} 2`],
    start: start.toISOString(),
    spielMinuten: r.spielMinuten,
    pauseMinuten: r.pauseMinuten,
    punkteSieg: r.punkteSieg,
    punkteUnentschieden: r.punkteUnentschieden,
    punkteNiederlage: r.punkteNiederlage,
    spielUmPlatz3: true,
    ...(r.legsZumSieg !== undefined ? { dartsModus: {}, startPunkte: 501 as const } : {}),
  };
}
