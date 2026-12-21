import type { Quelle, Spiel, Turnier } from "./types";

export interface TabellenZeile {
  teamId: string;
  spiele: number;
  siege: number;
  unentschieden: number;
  niederlagen: number;
  plus: number;
  minus: number;
  differenz: number;
  punkte: number;
}

export function hatErgebnis(sp: Spiel): boolean {
  return sp.toreHeim !== null && sp.toreGast !== null;
}

export function gruppenSpiele(t: Turnier, gruppeId: string): Spiel[] {
  return t.spiele.filter((sp) => sp.phase === "gruppe" && sp.gruppeId === gruppeId);
}

export function gruppeAbgeschlossen(t: Turnier, gruppeId: string): boolean {
  const spiele = gruppenSpiele(t, gruppeId);
  return spiele.length > 0 && spiele.every(hatErgebnis);
}

function leereZeile(teamId: string): TabellenZeile {
  return {
    teamId,
    spiele: 0,
    siege: 0,
    unentschieden: 0,
    niederlagen: 0,
    plus: 0,
    minus: 0,
    differenz: 0,
    punkte: 0,
  };
}

function zaehle(t: Turnier, teamIds: string[], spiele: Spiel[]): Map<string, TabellenZeile> {
  const s = t.einstellungen;
  const zeilen = new Map(teamIds.map((id) => [id, leereZeile(id)]));
  for (const sp of spiele) {
    if (!hatErgebnis(sp) || sp.heim.typ !== "team" || sp.gast.typ !== "team") continue;
    const h = zeilen.get(sp.heim.teamId);
    const g = zeilen.get(sp.gast.teamId);
    if (!h || !g) continue;
    const th = sp.toreHeim!;
    const tg = sp.toreGast!;
    h.spiele++;
    g.spiele++;
    h.plus += th;
    h.minus += tg;
    g.plus += tg;
    g.minus += th;
    if (th > tg) {
      h.siege++;
      g.niederlagen++;
      h.punkte += s.punkteSieg;
      g.punkte += s.punkteNiederlage;
    } else if (th < tg) {
      g.siege++;
      h.niederlagen++;
      g.punkte += s.punkteSieg;
      h.punkte += s.punkteNiederlage;
    } else {
      h.unentschieden++;
      g.unentschieden++;
      h.punkte += s.punkteUnentschieden;
      g.punkte += s.punkteUnentschieden;
    }
  }
  for (const z of zeilen.values()) z.differenz = z.plus - z.minus;
  return zeilen;
}

/**
 * Tabelle einer Gruppe. Reihenfolge: Punkte, Differenz, erzielte Tore/Punkte/Sätze,
 * direkter Vergleich (Punkte, Differenz), danach alphabetisch.
 */
export function tabelle(t: Turnier, gruppeId: string): TabellenZeile[] {
  const gruppe = t.gruppen.find((g) => g.id === gruppeId);
  if (!gruppe) return [];
  const spiele = gruppenSpiele(t, gruppeId);
  const zeilen = [...zaehle(t, gruppe.teamIds, spiele).values()];
  const name = (id: string) => t.teams.find((x) => x.id === id)?.name ?? "";
  const haupt = (a: TabellenZeile, b: TabellenZeile) =>
    b.punkte - a.punkte || b.differenz - a.differenz || b.plus - a.plus;
  zeilen.sort(haupt);

  // Gleichstände über den direkten Vergleich auflösen
  const ergebnis: TabellenZeile[] = [];
  for (let i = 0; i < zeilen.length; ) {
    let j = i + 1;
    while (j < zeilen.length && haupt(zeilen[i], zeilen[j]) === 0) j++;
    const block = zeilen.slice(i, j);
    if (block.length > 1) {
      const ids = block.map((z) => z.teamId);
      const direkt = zaehle(
        t,
        ids,
        spiele.filter(
          (sp) =>
            sp.heim.typ === "team" &&
            sp.gast.typ === "team" &&
            ids.includes(sp.heim.teamId) &&
            ids.includes(sp.gast.teamId),
        ),
      );
      block.sort((a, b) => {
        const da = direkt.get(a.teamId)!;
        const db = direkt.get(b.teamId)!;
        return (
          db.punkte - da.punkte ||
          db.differenz - da.differenz ||
          name(a.teamId).localeCompare(name(b.teamId), "de")
        );
      });
    }
    ergebnis.push(...block);
    i = j;
  }
  return ergebnis;
}

/** Sieger eines Spiels, sobald es entschieden ist. */
export function siegerSeite(sp: Spiel): "heim" | "gast" | null {
  if (!hatErgebnis(sp)) return null;
  if (sp.toreHeim! > sp.toreGast!) return "heim";
  if (sp.toreHeim! < sp.toreGast!) return "gast";
  const eh = sp.entscheidungHeim;
  const eg = sp.entscheidungGast;
  if (eh != null && eg != null && eh !== eg) return eh > eg ? "heim" : "gast";
  return null;
}

/** Löst eine Quelle zu einer Team-ID auf, sofern sie schon feststeht. */
export function loeseAuf(t: Turnier, q: Quelle): string | null {
  switch (q.typ) {
    case "team":
      return q.teamId;
    case "gruppe": {
      if (!gruppeAbgeschlossen(t, q.gruppeId)) return null;
      return tabelle(t, q.gruppeId)[q.platz - 1]?.teamId ?? null;
    }
    case "sieger":
    case "verlierer": {
      const sp = t.spiele.find((x) => x.id === q.spielId);
      if (!sp) return null;
      const seite = siegerSeite(sp);
      if (!seite) return null;
      const gesucht = q.typ === "sieger" ? seite : seite === "heim" ? "gast" : "heim";
      return loeseAuf(t, gesucht === "heim" ? sp.heim : sp.gast);
    }
  }
}

export function teamName(t: Turnier, id: string | null): string | null {
  if (!id) return null;
  return t.teams.find((x) => x.id === id)?.name ?? null;
}

/** Platzhalter-Text, solange das Team noch nicht feststeht. */
export function quellenText(t: Turnier, q: Quelle): string {
  switch (q.typ) {
    case "team":
      return teamName(t, q.teamId) ?? "?";
    case "gruppe": {
      const g = t.gruppen.find((x) => x.id === q.gruppeId);
      return `${q.platz}. Gruppe ${g?.name ?? "?"}`;
    }
    case "sieger":
    case "verlierer": {
      const sp = t.spiele.find((x) => x.id === q.spielId);
      const wer = q.typ === "sieger" ? "Sieger" : "Verlierer";
      if (!sp) return wer;
      const anzahl = t.spiele.filter(
        (x) => x.phase === "ko" && x.rundenName === sp.rundenName,
      ).length;
      return anzahl > 1 ? `${wer} ${sp.rundenName} ${sp.position}` : `${wer} ${sp.rundenName}`;
    }
  }
}

/** Anzeigename: echtes Team, falls bekannt, sonst Platzhalter. */
export function anzeigeName(t: Turnier, q: Quelle): { name: string; fest: boolean } {
  const id = loeseAuf(t, q);
  const name = teamName(t, id);
  return name ? { name, fest: true } : { name: quellenText(t, q), fest: false };
}

/** Ob ein Spiel gespielt werden kann, d. h. beide Teams feststehen. */
export function spielBereit(t: Turnier, sp: Spiel): boolean {
  return loeseAuf(t, sp.heim) !== null && loeseAuf(t, sp.gast) !== null;
}

export function spielEnde(t: Turnier, sp: Spiel): number {
  return new Date(sp.beginn).getTime() + t.einstellungen.spielMinuten * 60_000;
}

export interface Fortschritt {
  gespielt: number;
  gesamt: number;
}

export function fortschritt(t: Turnier): Fortschritt {
  return { gespielt: t.spiele.filter(hatErgebnis).length, gesamt: t.spiele.length };
}

/** Turniersieger, sobald das Finale (bzw. bei reinem Gruppenformat die einzige Gruppe) entschieden ist. */
export function turnierSieger(t: Turnier): string | null {
  const finale = t.spiele.find((sp) => sp.phase === "ko" && sp.rundenName === "Finale");
  if (finale) {
    const seite = siegerSeite(finale);
    return seite ? loeseAuf(t, seite === "heim" ? finale.heim : finale.gast) : null;
  }
  if (t.einstellungen.format === "gruppen" && t.gruppen.length === 1) {
    const g = t.gruppen[0];
    return gruppeAbgeschlossen(t, g.id) ? (tabelle(t, g.id)[0]?.teamId ?? null) : null;
  }
  return null;
}
