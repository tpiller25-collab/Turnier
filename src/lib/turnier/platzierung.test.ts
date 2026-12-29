import { describe, expect, it } from "vitest";
import { spielerAnalyse } from "./analyse";
import { showDaten } from "./auslosungsshow";
import { boardKarten, loeseAuf, spielBereit, tabelle, turnierSieger } from "./auswertung";
import { modusFuerSpiel } from "./darts";
import { erstelleTurnier, standardEinstellungen } from "./generator";
import { entfernePlatzierung, planeAllePlatzierungen, planePlatzierung, platzierungsBloecke, platzierungsSpiele } from "./platzierung";
import { loseRundeAus } from "./schweizer";
import type { Turnier } from "./types";

/** Wie der Pally Cup: 15 Spieler, 3 Boards, 4 Runden, die besten 8 weiter. */
function cup(): Turnier {
  const t = erstelleTurnier({
    name: "Pally Cup",
    sportart: "darts",
    teamNamen: Array.from({ length: 15 }, (_, i) => `Spieler ${i + 1}`),
    einstellungen: {
      ...standardEinstellungen("darts"),
      format: "schweizer",
      schweizerRunden: 4,
      weiterProGruppe: 8,
      felder: ["Board 1", "Board 2", "Board 3"],
      start: "2026-12-29T16:00:00.000Z",
      dartsModus: { "schweizer:4": { einheit: "legs", zumSieg: 2, out: "single" } },
    },
  });
  for (let r = 1; r <= 4; r++) {
    loseRundeAus(t, r);
    for (const sp of t.spiele.filter((s) => s.phase === "gruppe" && s.runde === r)) [sp.toreHeim, sp.toreGast] = [2, 0];
  }
  return t;
}
const spiel = (t: Turnier, name: string, position = 1) =>
  t.spiele.find((s) => s.rundenName === name && s.position === position)!;
const beide = (t: Turnier, name: string) => [spiel(t, name).heim, spiel(t, name).gast].map((q) => loeseAuf(t, q));

describe("Platzierungsspiele", () => {
  it("lassen sich im laufenden Turnier zuschalten, ohne etwas zu verändern", () => {
    const t = cup();
    const vf = spiel(t, "Viertelfinale");
    vf.live = { geraet: "x", heim: 1, gast: 0 };
    const finaleVorher = spiel(t, "Finale").beginn;
    const vorher = structuredClone(t.spiele);
    expect(platzierungsBloecke(t).map((b) => [b.von, b.bis, b.anzahl, b.aktiv])).toEqual([
      [5, 8, 4, false],
      [9, 15, 4, false],
    ]);
    planePlatzierung(planePlatzierung(t, "tabelle"), "viertelfinale");
    planePlatzierung(t, "tabelle"); // doppelt schadet nicht
    expect(platzierungsSpiele(t)).toHaveLength(8);
    expect(spiel(t, "Finale").beginn >= finaleVorher).toBe(true);
    const ohneFinale = (l: typeof vorher) => l.filter((s) => s.rundenName !== "Finale");
    expect(ohneFinale(t.spiele.slice(0, vorher.length))).toEqual(ohneFinale(vorher));

    // Kein Board doppelt belegt, das Finale kommt zum Schluss
    const plaetze = t.spiele.map((s) => `${s.beginn}:${s.feld}`);
    expect(new Set(plaetze).size).toBe(plaetze.length);
    expect(platzierungsSpiele(t).every((s) => s.beginn < spiel(t, "Finale").beginn)).toBe(true);
  });

  it("paart nach der Tabelle und übernimmt den Modus der letzten Runde", () => {
    const t = planePlatzierung(cup(), "tabelle");
    const tab = tabelle(t, t.gruppen[0].id).map((z) => z.teamId);
    expect(beide(t, "Spiel um Platz 9")).toEqual([tab[8], tab[9]]);
    expect(beide(t, "Spiel um Platz 13")).toEqual([tab[12], null]);
    expect(beide(t, "Platz 13 bis 15, Spiel 1")).toEqual([tab[13], tab[14]]);
    const sp = spiel(t, "Platz 13 bis 15, Spiel 1");
    [sp.toreHeim, sp.toreGast] = [0, 2];
    expect(beide(t, "Spiel um Platz 13")).toEqual([tab[12], tab[14]]);
    expect(spielerAnalyse(t, tab[13]).abschneiden).toBe("Platz 15");
    expect(spielerAnalyse(t, tab[14]).abschneiden).toBe("Spielt noch um Platz 13");
    expect(spielBereit(t, spiel(t, "Spiel um Platz 11"))).toBe(true);
    expect(modusFuerSpiel(t, spiel(t, "Spiel um Platz 9"))).toMatchObject({ zumSieg: 2, out: "single" });
    [spiel(t, "Spiel um Platz 9").toreHeim, spiel(t, "Spiel um Platz 9").toreGast] = [1, 2];
    expect(spielerAnalyse(t, tab[9]).abschneiden).toBe("Platz 9");
    expect(spielerAnalyse(t, tab[8]).abschneiden).toBe("Platz 10");
    // Die Show zeigt weiter nur die Viertelfinals
    expect(showDaten(t, "ko")!.paarungen).toHaveLength(4);
  });

  it("spielt Platz 5 bis 8 unter den Verlierern der Viertelfinals aus", () => {
    const t = planePlatzierung(cup(), "viertelfinale");
    const verlierer = [1, 2, 3, 4].map((p) => {
      const sp = spiel(t, "Viertelfinale", p);
      [sp.toreHeim, sp.toreGast] = [3, 1];
      return loeseAuf(t, sp.gast);
    });
    expect(beide(t, "Platz 5 bis 8, Spiel 1")).toEqual([verlierer[0], verlierer[1]]);
    expect(beide(t, "Platz 5 bis 8, Spiel 2")).toEqual([verlierer[2], verlierer[3]]);
    for (const n of [1, 2]) {
      const sp = spiel(t, `Platz 5 bis 8, Spiel ${n}`);
      [sp.toreHeim, sp.toreGast] = [2, 0];
    }
    expect(beide(t, "Spiel um Platz 5")).toEqual([verlierer[0], verlierer[2]]);
    expect(beide(t, "Spiel um Platz 7")).toEqual([verlierer[1], verlierer[3]]);
    expect(turnierSieger(t)).toBeNull();
  });

  it("lassen sich nur entfernen, solange nichts gespielt ist", () => {
    const t = planePlatzierung(planePlatzierung(cup(), "tabelle"), "viertelfinale");
    [spiel(t, "Spiel um Platz 9").toreHeim, spiel(t, "Spiel um Platz 9").toreGast] = [2, 0];
    entfernePlatzierung(entfernePlatzierung(t, "tabelle"), "viertelfinale");
    expect(platzierungsSpiele(t).map((s) => s.platz)).toEqual([9, 11, 13, 14]);
  });

  it("spielt auf Wunsch alles auf einem Board, die Halbfinals weichen aus", () => {
    const t = cup();
    const vf = t.spiele.filter((s) => s.rundenName === "Viertelfinale").map((s) => ({ ...s }));
    planeAllePlatzierungen(t, 0);
    const alle = platzierungsSpiele(t);
    expect(alle).toHaveLength(8);
    expect(alle.every((s) => s.feld === 0)).toBe(true);
    expect(t.spiele.filter((s) => s.rundenName === "Viertelfinale")).toEqual(vf);
    expect(t.spiele.filter((s) => ["Halbfinale", "Spiel um Platz 3"].includes(s.rundenName!)).map((s) => s.feld)).not.toContain(0);
    const plaetze = t.spiele.map((s) => `${s.beginn}:${s.feld}`);
    expect(new Set(plaetze).size).toBe(plaetze.length);
    expect(alle.every((s) => s.beginn < spiel(t, "Finale").beginn)).toBe(true);
    // Wer noch auf ein Ergebnis wartet, ist später dran
    expect(spiel(t, "Spiel um Platz 13").beginn > spiel(t, "Platz 13 bis 15, Spiel 1").beginn).toBe(true);
    expect(spiel(t, "Spiel um Platz 5").beginn > spiel(t, "Platz 5 bis 8, Spiel 2").beginn).toBe(true);
  });

  it("zeigt in der Live-Ansicht jedes laufende Spiel, auch zwei am selben Board", () => {
    const t = planeAllePlatzierungen(cup(), 0);
    const live = { geraet: "x", heim: 0, gast: 0 };
    const vf = spiel(t, "Viertelfinale");
    const p9 = spiel(t, "Spiel um Platz 9");
    vf.live = p9.live = live;
    expect(vf.feld).toBe(p9.feld);
    expect(boardKarten(t).map((k) => k.spiel.id)).toEqual(expect.arrayContaining([vf.id, p9.id]));
    expect(boardKarten(t)).toHaveLength(2);
    p9.feld = 1;
    const karten = boardKarten(t);
    expect(karten.map((k) => k.name)).toEqual(["Board 1", "Board 2"]);
    expect(karten[1].spiel.id).toBe(p9.id);
    // Zählt niemand, stehen die Boards da, deren nächste Paarung feststeht
    vf.live = p9.live = null;
    expect(boardKarten(t).map((k) => k.name)).toEqual(["Board 1", "Board 2", "Board 3"]);
    for (const sp of t.spiele) if (sp.rundenName !== "Finale" && sp.id !== p9.id) [sp.toreHeim, sp.toreGast] = [3, 0];
    expect(boardKarten(t).map((k) => k.name)).toEqual(["Board 1", "Board 2"]);
    spiel(t, "Halbfinale").toreHeim = null;
    expect(boardKarten(t).map((k) => k.name)).toEqual(["Board 2", "Board 3"]);
  });

  it("ergänzt ein fehlendes Spiel um Platz 3", () => {
    const t = cup();
    t.spiele = t.spiele.filter((s) => s.rundenName !== "Spiel um Platz 3");
    planeAllePlatzierungen(t);
    expect(platzierungsSpiele(t)).toHaveLength(8);
    expect(spiel(t, "Spiel um Platz 3").heim).toEqual({ typ: "verlierer", spielId: spiel(t, "Halbfinale").id });
    expect(spiel(t, "Finale").beginn > spiel(t, "Spiel um Platz 3").beginn).toBe(true);
    expect(platzierungsBloecke(t).every((b) => b.aktiv)).toBe(true);
  });
});
