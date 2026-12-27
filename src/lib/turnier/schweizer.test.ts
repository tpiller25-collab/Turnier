import { describe, expect, it } from "vitest";
import { freilosIn, hatErgebnis, loeseAuf, spielBereit, tabelle, turnierSieger } from "./auswertung";
import { spielerAnalyse } from "./analyse";
import { erstelleTurnier, pruefeEingabe, standardEinstellungen, type TurnierEingabe } from "./generator";
import { loseRundeAus, maxSchweizerRunden, schweizerSpalten, schweizerStand } from "./schweizer";
import { dartsRunden, modusFuerSpiel, modusKurz, pruefeErgebnis, rundenTitel, tabellenEinheit } from "./darts";
import { finishMoeglich } from "./statistik";
import type { Turnier } from "./types";

function eingabe(anzahl: number, runden = 4, weiter = 8): TurnierEingabe {
  return {
    name: "Pally Cup",
    sportart: "darts",
    teamNamen: Array.from({ length: anzahl }, (_, i) => `Spieler ${String(i + 1).padStart(2, "0")}`),
    einstellungen: {
      ...standardEinstellungen("darts"),
      format: "schweizer",
      schweizerRunden: runden,
      weiterProGruppe: weiter,
      felder: ["Board 1", "Board 2", "Board 3"],
      start: "2026-12-29T16:00:00.000Z",
    },
  };
}

/** Pseudozufall, damit fehlgeschlagene Tests wiederholbar sind. */
function zufall(saat: number) {
  let x = saat + 1;
  return () => (x = (x * 48271) % 2147483647) / 2147483647;
}

function spieleRunde(t: Turnier, runde: number, z: () => number) {
  for (const sp of t.spiele.filter((s) => s.phase === "gruppe" && s.runde === runde)) {
    const verlierer = Math.floor(z() * 3);
    [sp.toreHeim, sp.toreGast] = z() < 0.5 ? [3, verlierer] : [verlierer, 3];
  }
}

function spieleSchweizer(t: Turnier, z: () => number) {
  for (let r = 1; r <= t.einstellungen.schweizerRunden!; r++) {
    expect(schweizerStand(t)!.auslosbar).toBe(r);
    loseRundeAus(t, r);
    spieleRunde(t, r, z);
  }
}

const paar = (t: Turnier, sp: Turnier["spiele"][number]) =>
  [loeseAuf(t, sp.heim), loeseAuf(t, sp.gast)].sort().join("|");

describe("Schweizer System", () => {
  it("plant 13 Spieler auf 3 Boards: 4 Runden mit je 6 Spielen, dann Viertelfinale", () => {
    const t = erstelleTurnier(eingabe(13));
    for (const r of [1, 2, 3, 4])
      expect(t.spiele.filter((s) => s.phase === "gruppe" && s.runde === r)).toHaveLength(6);
    expect(t.spiele.filter((s) => s.rundenName === "Viertelfinale")).toHaveLength(4);
    expect(t.spiele).toHaveLength(32);
    // Eine Runde beginnt erst nach der vorigen
    for (const r of [2, 3, 4]) {
      const zeiten = (x: number) => t.spiele.filter((s) => s.phase === "gruppe" && s.runde === x).map((s) => s.beginn);
      expect(zeiten(r).sort()[0] > zeiten(r - 1).sort().at(-1)!).toBe(true);
    }
    expect(schweizerStand(t)).toMatchObject({ runde: 0, runden: 4, offen: 0, auslosbar: 1 });
    loseRundeAus(t, 1);
    expect(schweizerStand(t)).toMatchObject({ runde: 1, runden: 4, offen: 6, auslosbar: null, veraltet: null });
  });

  it("lost für jede Größe bis zur Höchstzahl an Runden ohne Wiederholung aus", () => {
    for (let n = 2; n <= 32; n++) {
      for (let saat = 0; saat < 8; saat++) {
        const max = maxSchweizerRunden(n);
        const t = erstelleTurnier(eingabe(n, max, 0));
        spieleSchweizer(t, zufall(saat * 100 + n));
        const paare = t.spiele.map((sp) => paar(t, sp));
        expect(new Set(paare).size).toBe(paare.length);
        for (let r = 1; r <= max; r++) {
          const ids = t.spiele.filter((s) => s.runde === r).flatMap((s) => paar(t, s).split("|"));
          expect(new Set(ids).size).toBe(n - (n % 2));
        }
        const frei = Array.from({ length: max }, (_, i) => freilosIn(t, t.gruppen[0], i + 1)).filter(Boolean);
        expect(frei).toHaveLength(n % 2 ? max : 0);
        expect(new Set(frei).size).toBe(frei.length);
      }
    }
  });

  it("lässt in Runde 2 Sieger gegen Sieger spielen", () => {
    const t = erstelleTurnier(eingabe(8, 3, 4));
    loseRundeAus(t, 1);
    spieleRunde(t, 1, zufall(3));
    const punkte = new Map(tabelle(t, t.gruppen[0].id).map((z) => [z.teamId, z.punkte]));
    loseRundeAus(t, 2);
    for (const sp of t.spiele.filter((s) => s.phase === "gruppe" && s.runde === 2))
      expect(punkte.get(loeseAuf(t, sp.heim)!)).toBe(punkte.get(loeseAuf(t, sp.gast)!));
  });

  it("zählt das Freilos als Sieg ohne Legs", () => {
    const t = erstelleTurnier(eingabe(13));
    loseRundeAus(t, 1);
    const frei = freilosIn(t, t.gruppen[0], 1)!;
    const zeile = tabelle(t, t.gruppen[0].id).find((z) => z.teamId === frei)!;
    expect(zeile).toMatchObject({ spiele: 1, siege: 1, punkte: 2, differenz: 0 });
    expect(spielerAnalyse(t, frei).freilose).toEqual([1]);
  });

  it("berechnet Buchholz als Punktsumme der Gegner", () => {
    const t = erstelleTurnier(eingabe(4, 2, 0));
    spieleSchweizer(t, zufall(5));
    const tab = tabelle(t, t.gruppen[0].id);
    for (const z of tab) {
      const gegner = t.spiele
        .map((sp) => paar(t, sp).split("|"))
        .filter((p) => p.includes(z.teamId))
        .map((p) => p.find((x) => x !== z.teamId)!);
      expect(z.buchholz).toBe(gegner.reduce((n, g) => n + tab.find((x) => x.teamId === g)!.punkte, 0));
    }
  });

  it("bringt die besten 8 ins Viertelfinale (1 gegen 8) und findet einen Sieger", () => {
    const t = erstelleTurnier(eingabe(13));
    const z = zufall(7);
    spieleSchweizer(t, z);
    const tab = tabelle(t, t.gruppen[0].id).map((x) => x.teamId);
    const vf1 = t.spiele.find((s) => s.rundenName === "Viertelfinale" && s.position === 1)!;
    expect([loeseAuf(t, vf1.heim), loeseAuf(t, vf1.gast)]).toEqual([tab[0], tab[7]]);
    for (const sp of t.spiele.filter((s) => s.phase === "ko")) {
      expect(spielBereit(t, sp)).toBe(true);
      [sp.toreHeim, sp.toreGast] = [3, 1];
    }
    expect(t.spiele.every(hatErgebnis)).toBe(true);
    expect(turnierSieger(t)).toBe(tab[0]);
  });

  it("bietet nach einer Korrektur das Neuauslosen an, solange die Runde nicht läuft", () => {
    const t = erstelleTurnier(eingabe(13));
    loseRundeAus(t, 1);
    spieleRunde(t, 1, zufall(1));
    loseRundeAus(t, 2);
    expect(schweizerStand(t)!.veraltet).toBeNull();
    const sp = t.spiele.find((s) => s.runde === 1 && s.phase === "gruppe")!;
    [sp.toreHeim, sp.toreGast] = [sp.toreGast, sp.toreHeim];
    expect(schweizerStand(t)!.veraltet).toBe(2);
    loseRundeAus(t, 2);
    expect(schweizerStand(t)!.veraltet).toBeNull();

    [sp.toreHeim, sp.toreGast] = [sp.toreGast, sp.toreHeim];
    const lauf = t.spiele.find((s) => s.runde === 2 && s.phase === "gruppe")!;
    [lauf.toreHeim, lauf.toreGast] = [3, 0];
    expect(schweizerStand(t)!.veraltet).toBeNull();
  });

  it("prüft Rundenzahl und Weiterkommende", () => {
    expect(pruefeEingabe(eingabe(13))).toEqual([]);
    expect(pruefeEingabe(eingabe(13, 8))[0]).toContain("höchstens 7");
    expect(pruefeEingabe(eingabe(6, 3, 8))[0]).toContain("höchstens 6");
    expect(pruefeEingabe(eingabe(13, 4, 1))[0]).toContain("mindestens 2");
    expect(pruefeEingabe(eingabe(13, 4, 0))).toEqual([]);
  });

  it("ordnet jede Paarung und jedes Freilos genau einem Bilanz-Kasten zu", () => {
    const t = erstelleTurnier(eingabe(13));
    expect(schweizerSpalten(t).map((s) => s.kaesten.map((k) => k.titel))).toEqual([
      ["0-0"],
      ["1-0", "0-1"],
      ["2-0", "1-1", "0-2"],
      ["3-0", "2-1", "1-2", "0-3"],
    ]);
    spieleSchweizer(t, zufall(11));
    for (const s of schweizerSpalten(t)) {
      expect(s.kaesten.flatMap((k) => k.spiele)).toHaveLength(6);
      expect(s.kaesten.filter((k) => k.freilos)).toHaveLength(1);
      for (const k of s.kaesten) {
        expect(k.bilanz.siege + k.bilanz.niederlagen).toBe(s.runde - 1);
        for (const sp of k.spiele)
          expect([loeseAuf(t, sp.heim), loeseAuf(t, sp.gast)].map((x) => s.bilanzVon.get(x!))).toContain(k.titel);
      }
    }
  });

  it("erlaubt pro Schweizer Runde einen eigenen Modus mit Single Out", () => {
    const e = eingabe(13);
    e.einstellungen.dartsModus = {
      "schweizer:1": { einheit: "legs", zumSieg: 2, out: "single" },
      "schweizer:2": { einheit: "saetze", zumSieg: 1 },
    };
    const t = erstelleTurnier(e);
    expect(dartsRunden(t).map((r) => rundenTitel(r)).slice(0, 5)).toEqual([
      "Runde 1", "Runde 2", "Runde 3", "Runde 4", "Viertelfinale",
    ]);
    const spiel = (r: number) => t.spiele.find((sp) => sp.phase === "gruppe" && sp.runde === r)!;
    expect(modusKurz(modusFuerSpiel(t, spiel(1))!)).toBe("501 · Bo3 Legs · Single Out");
    expect(pruefeErgebnis(t, spiel(1), 2, 1)).toBeNull();
    expect(pruefeErgebnis(t, spiel(1), 1, 1)).not.toBeNull();
    expect(pruefeErgebnis(t, spiel(2), 1, 0)).toBeNull();
    expect(pruefeErgebnis(t, spiel(3), 3, 2)).toBeNull();
    expect(tabellenEinheit(t).kurz).toBe("L/S");
  });

  it("behält den gemeinsamen Modus schon angelegter Turniere", () => {
    const e = eingabe(13);
    e.einstellungen.dartsModus = { gruppe: { einheit: "legs", zumSieg: 2 } };
    const t = erstelleTurnier(e);
    for (const sp of t.spiele.filter((x) => x.phase === "gruppe")) expect(modusFuerSpiel(t, sp)!.zumSieg).toBe(2);
  });
});

describe("Finishes mit Single Out", () => {
  it("lässt genau die Punktzahlen zu, die drei Darts treffen können", () => {
    const wuerfe = [0, 25, 50, ...Array.from({ length: 20 }, (_, i) => [i + 1, 2 * (i + 1), 3 * (i + 1)]).flat()];
    const moeglich = new Set(wuerfe.flatMap((a) => wuerfe.flatMap((b) => wuerfe.map((c) => a + b + c))));
    for (let n = 1; n <= 181; n++) expect([n, finishMoeglich(n, true)]).toEqual([n, moeglich.has(n)]);
    expect(finishMoeglich(180)).toBe(false);
  });
});
