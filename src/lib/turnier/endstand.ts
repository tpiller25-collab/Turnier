import { anzahlWeiter, loeseAuf, siegerSeite, tabelle, turnierSieger } from "./auswertung";
import type { Spiel, Turnier } from "./types";

export interface EndstandZeile {
  teamId: string;
  /** Bester noch möglicher Platz. Geteilte Plätze haben mehrere Zeilen mit derselben Zahl. */
  platz: number;
  /** Schlechtester noch möglicher Platz, solange ein Platzierungsspiel aussteht, sonst null. */
  offenBis: number | null;
}

/**
 * Platzierung aller Teilnehmer, sobald der Turniersieger feststeht (vorher null).
 * Wer in derselben Runde ausscheidet und kein Platzierungsspiel hat, teilt sich den Platz.
 */
export function endstand(t: Turnier): EndstandZeile[] | null {
  if (!turnierSieger(t)) return null;
  const plaetze = new Map<string, EndstandZeile>();
  const setze = (teamId: string | null, platz: number, offenBis: number | null = null) => {
    if (teamId) plaetze.set(teamId, { teamId, platz, offenBis });
  };
  let naechster = 1;
  const geteilt = (ids: (string | null)[]) => {
    for (const id of ids) setze(id, naechster);
    naechster += ids.length;
  };
  /** Sieger und Verlierer, oder null, solange das Spiel offen ist. */
  const ausgang = (sp: Spiel): [string | null, string | null] | null => {
    const seite = siegerSeite(sp);
    if (!seite) return null;
    const heim = loeseAuf(t, sp.heim);
    const gast = loeseAuf(t, sp.gast);
    return seite === "heim" ? [heim, gast] : [gast, heim];
  };

  // K.-o.-Baum vom Finale rückwärts: Je später man ausscheidet, desto besser der Platz
  const baum = t.spiele.filter(
    (sp) => sp.phase === "ko" && sp.platz === undefined && sp.rundenName !== "Spiel um Platz 3",
  );
  if (baum.length) geteilt([turnierSieger(t)]);
  for (const runde of [...new Set(baum.map((sp) => sp.runde))].sort((a, b) => b - a))
    geteilt(baum.filter((sp) => sp.runde === runde).map((sp) => ausgang(sp)?.[1] ?? null));

  // Wer nicht in die K.-o.-Runde kam: nach Tabellenplatz, bei mehreren Gruppen geteilt
  const tabellen = t.gruppen.map((g) => tabelle(t, g.id).map((z) => z.teamId));
  const laengste = Math.max(0, ...tabellen.map((x) => x.length));
  for (let i = anzahlWeiter(t); i < laengste; i++) geteilt(tabellen.flatMap((x) => (x[i] ? [x[i]] : [])));

  // Platzierungsspiele entscheiden geteilte Plätze. Frühe Spiele zuerst, spätere überschreiben sie.
  const platzierung = t.spiele
    .filter((sp) => sp.platz !== undefined || sp.rundenName === "Spiel um Platz 3")
    .sort((a, b) => a.runde - b.runde);
  for (const sp of platzierung) {
    const platz = sp.platz ?? 3;
    const ergebnis = ausgang(sp);
    const beide = [loeseAuf(t, sp.heim), loeseAuf(t, sp.gast)];
    if (sp.rundenName?.startsWith("Spiel um")) {
      if (ergebnis) ergebnis.forEach((id, i) => setze(id, platz + i));
      else beide.forEach((id) => setze(id, platz, platz + 1));
    } else if (platz === 5) {
      // Halbfinals um Platz 5: Danach geht es um 5 oder 7
      if (ergebnis) ergebnis.forEach((id, i) => setze(id, platz + 2 * i, platz + 2 * i + 1));
      else beide.forEach((id) => setze(id, platz, platz + 3));
    } else {
      // Die letzten drei: Der Sieger spielt noch um den Platz davor, der Verlierer ist Letzter
      if (ergebnis) {
        setze(ergebnis[0], platz - 1, platz);
        setze(ergebnis[1], platz + 1);
      } else beide.forEach((id) => setze(id, platz - 1, platz + 1));
    }
  }
  return [...plaetze.values()].sort((a, b) => a.platz - b.platz || (a.offenBis ?? 0) - (b.offenBis ?? 0));
}
