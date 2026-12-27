import { describe, expect, it } from "vitest";
import {
  baumReihenfolge,
  erstelleTurnier,
  jederGegenJeden,
  pruefeEingabe,
  standardEinstellungen,
  type TurnierEingabe,
} from "./generator";
import { anzeigeName, loeseAuf, tabelle, turnierSieger } from "./auswertung";
import {
  dartsRunden,
  einheitlicheStartPunkte,
  modusFuer,
  modusKurz,
  pruefeErgebnis,
  setzeStartPunkteFuerAlle,
  startPunkte,
  startPunkteText,
} from "./darts";
import { bestenlisten, finishesVon, leseFinishes, pruefeStats } from "./statistik";
import { spielerAnalyse } from "./analyse";
import type { Spiel, Turnier } from "./types";

function eingabe(teams: number, teil: Partial<TurnierEingabe["einstellungen"]> = {}): TurnierEingabe {
  return {
    name: "Testcup",
    sportart: "fussball",
    teamNamen: Array.from({ length: teams }, (_, i) => `Team ${i + 1}`),
    einstellungen: {
      ...standardEinstellungen("fussball"),
      start: "2027-01-10T09:00:00.000Z",
      ...teil,
    },
  };
}

function id(t: Turnier, name: string) {
  return t.teams.find((x) => x.name === name)!.id;
}

/** Spielt alle Gruppenspiele: das Team mit dem kleineren Index gewinnt 2:0. */
function spieleGruppen(t: Turnier) {
  for (const sp of t.spiele.filter((s) => s.phase === "gruppe")) {
    const h = t.teams.findIndex((x) => sp.heim.typ === "team" && x.id === sp.heim.teamId);
    const g = t.teams.findIndex((x) => sp.gast.typ === "team" && x.id === sp.gast.teamId);
    sp.toreHeim = h < g ? 2 : 0;
    sp.toreGast = h < g ? 0 : 2;
  }
}

describe("jederGegenJeden", () => {
  it("lässt jedes Paar genau einmal spielen", () => {
    for (const n of [2, 3, 4, 5, 6, 7]) {
      const ids = Array.from({ length: n }, (_, i) => `t${i}`);
      const paare = jederGegenJeden(ids).flat();
      expect(paare).toHaveLength((n * (n - 1)) / 2);
      const schluessel = new Set(paare.map(([a, b]) => [a, b].sort().join("-")));
      expect(schluessel.size).toBe(paare.length);
    }
  });

  it("lässt kein Team zweimal pro Runde spielen", () => {
    const runden = jederGegenJeden(["a", "b", "c", "d", "e", "f"]);
    for (const r of runden) {
      const ids = r.flat();
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

describe("baumReihenfolge", () => {
  it("setzt die Besten in verschiedene Hälften", () => {
    expect(baumReihenfolge(4)).toEqual([1, 4, 2, 3]);
    expect(baumReihenfolge(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
  });
});

describe("erstelleTurnier", () => {
  it("baut 2 Gruppen mit Halbfinale, Spiel um Platz 3 und Finale", () => {
    const t = erstelleTurnier(eingabe(8));
    expect(t.gruppen).toHaveLength(2);
    expect(t.gruppen.every((g) => g.teamIds.length === 4)).toBe(true);
    const ko = t.spiele.filter((s) => s.phase === "ko");
    expect(ko.map((s) => s.rundenName)).toEqual([
      "Halbfinale",
      "Halbfinale",
      "Spiel um Platz 3",
      "Finale",
    ]);
    // Halbfinale über Kreuz: Gruppenerster gegen Zweiten der anderen Gruppe
    for (const hf of ko.slice(0, 2)) {
      expect(hf.heim.typ === "gruppe" && hf.gast.typ === "gruppe").toBe(true);
      if (hf.heim.typ === "gruppe" && hf.gast.typ === "gruppe") {
        expect(hf.heim.gruppeId).not.toBe(hf.gast.gruppeId);
      }
    }
  });

  it("vergibt Felder und Zeiten ohne Doppelbelegung", () => {
    const t = erstelleTurnier(eingabe(10, { felder: ["A", "B", "C"] }));
    const proSlot = new Map<string, Spiel[]>();
    for (const sp of t.spiele) {
      proSlot.set(sp.beginn, [...(proSlot.get(sp.beginn) ?? []), sp]);
    }
    for (const spiele of proSlot.values()) {
      const felder = spiele.map((s) => s.feld);
      expect(new Set(felder).size).toBe(felder.length);
      expect(Math.max(...felder)).toBeLessThan(3);
      const teams = spiele.flatMap((s) =>
        [s.heim, s.gast].flatMap((q) => (q.typ === "team" ? [q.teamId] : [])),
      );
      expect(new Set(teams).size).toBe(teams.length);
    }
    // K.-o.-Spiele beginnen erst nach dem letzten Gruppenspiel
    const letzteGruppe = Math.max(
      ...t.spiele.filter((s) => s.phase === "gruppe").map((s) => +new Date(s.beginn)),
    );
    for (const sp of t.spiele.filter((s) => s.phase === "ko")) {
      expect(+new Date(sp.beginn)).toBeGreaterThan(letzteGruppe);
    }
  });

  it("gibt bei 6 Teams im K.-o.-Modus den zwei Besten ein Freilos", () => {
    const t = erstelleTurnier(eingabe(6, { format: "ko" }));
    const ko = t.spiele;
    expect(ko.filter((s) => s.rundenName === "Viertelfinale")).toHaveLength(2);
    expect(ko.filter((s) => s.rundenName === "Halbfinale")).toHaveLength(2);
    expect(ko.filter((s) => s.rundenName === "Finale")).toHaveLength(1);
    // Team 1 steht direkt im Halbfinale
    const hf = ko.filter((s) => s.rundenName === "Halbfinale");
    expect(hf.some((s) => s.heim.typ === "team" && s.heim.teamId === id(t, "Team 1"))).toBe(true);
  });
});

describe("Auswertung", () => {
  it("berechnet die Tabelle und füllt den K.-o.-Baum", () => {
    const t = erstelleTurnier(eingabe(8));
    spieleGruppen(t);
    const [a, b] = t.gruppen;
    const ta = tabelle(t, a.id);
    expect(ta[0].punkte).toBe(9);
    expect(ta.map((z) => t.teams.find((x) => x.id === z.teamId)!.name)).toEqual([
      "Team 1",
      "Team 3",
      "Team 5",
      "Team 7",
    ]);
    expect(tabelle(t, b.id)[0].teamId).toBe(id(t, "Team 2"));

    const [hf1, hf2, platz3, finale] = t.spiele.filter((s) => s.phase === "ko");
    expect(anzeigeName(t, hf1.heim)).toEqual({ name: "Team 1", fest: true });
    expect(loeseAuf(t, hf1.gast)).toBe(id(t, "Team 4"));
    expect(anzeigeName(t, finale.heim)).toEqual({ name: "Sieger Halbfinale 1", fest: false });

    hf1.toreHeim = 1;
    hf1.toreGast = 1;
    hf1.entscheidungHeim = 4;
    hf1.entscheidungGast = 5;
    hf2.toreHeim = 3;
    hf2.toreGast = 0;
    expect(loeseAuf(t, finale.heim)).toBe(id(t, "Team 4"));
    expect(loeseAuf(t, platz3.heim)).toBe(id(t, "Team 1"));
    expect(turnierSieger(t)).toBeNull();
    finale.toreHeim = 0;
    finale.toreGast = 2;
    expect(turnierSieger(t)).toBe(loeseAuf(t, finale.gast));
  });

  it("nutzt den direkten Vergleich bei Gleichstand", () => {
    const t = erstelleTurnier(eingabe(3, { format: "gruppen", gruppenAnzahl: 1 }));
    const g = t.gruppen[0];
    const spiel = (x: string, y: string) =>
      t.spiele.find(
        (s) =>
          s.heim.typ === "team" &&
          s.gast.typ === "team" &&
          [s.heim.teamId, s.gast.teamId].sort().join() === [id(t, x), id(t, y)].sort().join(),
      )!;
    const setze = (x: string, y: string, tx: number, ty: number) => {
      const s = spiel(x, y);
      const heimIstX = s.heim.typ === "team" && s.heim.teamId === id(t, x);
      s.toreHeim = heimIstX ? tx : ty;
      s.toreGast = heimIstX ? ty : tx;
    };
    // Alle drei mit 3 Punkten und Differenz 0, Tore gleich: 1:0 Ringspiel
    setze("Team 1", "Team 2", 1, 0);
    setze("Team 2", "Team 3", 1, 0);
    setze("Team 3", "Team 1", 1, 0);
    const z = tabelle(t, g.id);
    expect(z.every((r) => r.punkte === 3)).toBe(true);
    // Kompletter Gleichstand → alphabetisch
    expect(z.map((r) => t.teams.find((x) => x.id === r.teamId)!.name)).toEqual([
      "Team 1",
      "Team 2",
      "Team 3",
    ]);
    expect(turnierSieger(t)).toBe(id(t, "Team 1"));
  });

  it("meldet ungültige Eingaben auf Deutsch", () => {
    expect(pruefeEingabe({ ...eingabe(3), name: "" })).toContain(
      "Bitte gib dem Turnier einen Namen.",
    );
    expect(pruefeEingabe(eingabe(3))).toContain(
      "Für 2 Gruppen braucht es mindestens 4 Teams.",
    );
    expect(pruefeEingabe(eingabe(8))).toEqual([]);
  });
});

describe("Darts", () => {
  const darts = (teil: Partial<TurnierEingabe["einstellungen"]> = {}): TurnierEingabe => ({
    name: "Dartsabend",
    sportart: "darts",
    teamNamen: Array.from({ length: 16 }, (_, i) => `Spieler ${i + 1}`),
    einstellungen: {
      ...standardEinstellungen("darts"),
      start: "2027-01-10T18:00:00.000Z",
      gruppenAnzahl: 4,
      weiterProGruppe: 4,
      ...teil,
    },
  });

  it("nutzt Boards und First to 3 Legs als Standard", () => {
    const e = standardEinstellungen("darts");
    expect(e.felder).toEqual(["Board 1", "Board 2"]);
    const t = erstelleTurnier(darts());
    expect(modusFuer(t, "Finale")).toEqual({ einheit: "legs", zumSieg: 3, startPunkte: 501 });
    expect(modusFuer(erstelleTurnier(eingabe(4)), "gruppe")).toBeNull();
  });

  it("spricht in Fehlermeldungen von Spielern", () => {
    expect(pruefeEingabe({ ...darts(), teamNamen: ["Anna"] })).toContain(
      "Es braucht mindestens 2 Spieler.",
    );
  });

  it("listet die Runden in Spielreihenfolge", () => {
    expect(dartsRunden(erstelleTurnier(darts()))).toEqual([
      "gruppe",
      "Achtelfinale",
      "Viertelfinale",
      "Halbfinale",
      "Spiel um Platz 3",
      "Finale",
    ]);
  });

  it("prüft das Ergebnis je Runde in Legs oder Sätzen", () => {
    const t = erstelleTurnier(
      darts({
        dartsModus: {
          gruppe: { einheit: "legs", zumSieg: 2 },
          Achtelfinale: { einheit: "legs", zumSieg: 3 },
          Viertelfinale: { einheit: "saetze", zumSieg: 2 },
          Halbfinale: { einheit: "saetze", zumSieg: 3 },
          Finale: { einheit: "saetze", zumSieg: 4 },
        },
      }),
    );
    const spiel = (k: string) =>
      t.spiele.find((sp) => (k === "gruppe" ? sp.phase === "gruppe" : sp.rundenName === k))!;
    expect(pruefeErgebnis(t, spiel("gruppe"), 2, 1)).toBeNull();
    expect(pruefeErgebnis(t, spiel("gruppe"), 3, 1)).not.toBeNull();
    expect(pruefeErgebnis(t, spiel("Achtelfinale"), 1, 3)).toBeNull();
    expect(pruefeErgebnis(t, spiel("Viertelfinale"), 2, 0)).toBeNull();
    expect(pruefeErgebnis(t, spiel("Halbfinale"), 2, 1)).toMatch(/First to 3 Sätze \(Best of 5\)/);
    expect(pruefeErgebnis(t, spiel("Finale"), 4, 3)).toBeNull();
    expect(pruefeErgebnis(t, spiel("Finale"), 4, 4)).not.toBeNull();
    // ohne eigene Einstellung: Standard First to 3 Legs
    expect(pruefeErgebnis(t, spiel("Spiel um Platz 3"), 3, 2)).toBeNull();
  });

  it("lässt andere Sportarten unverändert", () => {
    const t = erstelleTurnier(eingabe(4));
    expect(pruefeErgebnis(t, t.spiele[0], 7, 0)).toBeNull();
  });

  it("nutzt alte Turniere mit legsZumSieg weiter", () => {
    const t = erstelleTurnier(darts({ dartsModus: undefined, legsZumSieg: 4 }));
    expect(modusFuer(t, "gruppe")).toEqual({ einheit: "legs", zumSieg: 4, startPunkte: 501 });
  });
});

describe("Darts-Statistik", () => {
  const t = () =>
    erstelleTurnier({
      name: "Stats",
      sportart: "darts",
      teamNamen: ["Anna", "Ben", "Carla"],
      einstellungen: { ...standardEinstellungen("darts"), format: "gruppen", gruppenAnzahl: 1 },
    });

  it("prüft Eingaben", () => {
    expect(pruefeStats({ average: 65.4, hundertachtzig: 2, highFinish: 170 })).toBeNull();
    expect(pruefeStats({ average: 181 })).not.toBeNull();
    expect(pruefeStats({ highFinish: 169 })).toMatch(/kein mögliches Finish/);
    expect(pruefeStats({ highFinish: 1 })).not.toBeNull();
    expect(pruefeStats({ hundertachtzig: 1.5 })).not.toBeNull();
  });

  it("baut Bestenlisten über alle Spiele", () => {
    const tu = t();
    const name = (id: string) => tu.teams.find((x) => x.id === id)!.name;
    for (const sp of tu.spiele) {
      const h = name((sp.heim as { teamId: string }).teamId);
      const g = name((sp.gast as { teamId: string }).teamId);
      const werte: Record<string, { average: number; hundertachtzig: number; highFinish: number | null }> = {
        Anna: { average: 60, hundertachtzig: 1, highFinish: 100 },
        Ben: { average: 80, hundertachtzig: 0, highFinish: null },
        Carla: { average: 40, hundertachtzig: 2, highFinish: 121 },
      };
      sp.statsHeim = werte[h];
      sp.statsGast = werte[g];
    }
    // Ein Spiel ohne Average für Anna
    const annaSpiel = tu.spiele.find((sp) => sp.statsHeim?.average === 60)!;
    annaSpiel.statsHeim = { average: null, hundertachtzig: 3 };
    const b = bestenlisten(tu);
    expect(b.average.map((z) => name(z.teamId))).toEqual(["Ben", "Anna", "Carla"]);
    expect(b.average[1].spieleMitAverage).toBe(1);
    expect(b.hundertachtzig.map((z) => [name(z.teamId), z.hundertachtzig])).toEqual([
      ["Anna", 4],
      ["Carla", 4],
    ]);
    expect(b.highFinish.map((z) => [name(z.teamId), z.highFinish])).toEqual([
      ["Carla", 121],
      ["Anna", 100],
    ]);
  });
});

describe("Mehrere Finishes und Spieleranalyse", () => {
  const turnier = () => {
    const t = erstelleTurnier({
      name: "Analyse",
      sportart: "darts",
      teamNamen: ["Anna", "Ben", "Carla", "Dennis"],
      einstellungen: {
        ...standardEinstellungen("darts"),
        format: "gruppen_ko",
        gruppenAnzahl: 1,
        weiterProGruppe: 2,
        spielUmPlatz3: false,
        dartsModus: { Finale: { einheit: "saetze", zumSieg: 2 } },
      },
    });
    const id = (n: string) => t.teams.find((x) => x.name === n)!.id;
    const rang = ["Anna", "Ben", "Carla", "Dennis"];
    for (const sp of t.spiele.filter((x) => x.phase === "gruppe")) {
      const h = rang.indexOf(t.teams.find((x) => x.id === (sp.heim as { teamId: string }).teamId)!.name);
      const g = rang.indexOf(t.teams.find((x) => x.id === (sp.gast as { teamId: string }).teamId)!.name);
      sp.toreHeim = h < g ? 3 : 1;
      sp.toreGast = h < g ? 1 : 3;
    }
    return { t, id };
  };

  it("liest Finishes aus Text", () => {
    expect(leseFinishes("121, 104 100")).toEqual([121, 104, 100]);
    expect(leseFinishes("")).toEqual([]);
    expect(leseFinishes("12a")).toBeNull();
    expect(pruefeStats({ finishes: [121, 169] })).toMatch(/169/);
  });

  it("nutzt alte Einträge mit nur highFinish weiter", () => {
    expect(finishesVon({ highFinish: 99 })).toEqual([99]);
    expect(finishesVon({ highFinish: 99, finishes: [121, 99] })).toEqual([121, 99]);
    expect(finishesVon(undefined)).toEqual([]);
  });

  it("listet alle High Finishes einzeln", () => {
    const { t, id } = turnier();
    const sp = t.spiele.find((x) => x.phase === "gruppe")!;
    sp.statsHeim = { finishes: [121, 104, 40], highFinish: 121 };
    sp.statsGast = { highFinish: 100 };
    const b = bestenlisten(t);
    expect(b.highFinishes.map((f) => f.wert)).toEqual([121, 104, 100]);
    expect(b.highFinishes.filter((f) => f.teamId === loeseAuf(t, sp.heim))).toHaveLength(2);
    expect(id("Anna")).toBeTruthy();
  });

  it("wertet einen Spieler aus", () => {
    const { t, id } = turnier();
    const finale = t.spiele.find((x) => x.rundenName === "Finale")!;
    expect(loeseAuf(t, finale.heim)).toBe(id("Anna"));
    const vorher = spielerAnalyse(t, id("Anna"));
    expect(vorher.kommende.map((k) => [k.runde, k.gegner])).toEqual([["Finale", "Ben"]]);
    finale.toreHeim = 2;
    finale.toreGast = 1;
    finale.statsHeim = { average: 80, hundertachtzig: 2, finishes: [121, 32] };
    const anna = spielerAnalyse(t, id("Anna"));
    expect(anna.abschneiden).toMatch(/Turniersieger/);
    expect(anna.siege).toBe(4);
    expect(anna.legs).toEqual({ gewonnen: 9, verloren: 3 });
    expect(anna.saetze).toEqual({ gewonnen: 2, verloren: 1 });
    expect(anna.average?.schnitt).toBe(80);
    expect(anna.finishes).toEqual([121, 32]);
    expect(anna.highFinishes).toBe(1);
    expect(anna.rang.average).toEqual({ platz: 1, von: 1 });
    expect(spielerAnalyse(t, id("Ben")).abschneiden).toMatch(/Finalist/);
    expect(spielerAnalyse(t, id("Dennis")).abschneiden).toMatch(/Gruppenphase ausgeschieden/);
  });
});

describe("Darts 501 oder 301", () => {
  it("startet neue Turniere mit 501 und merkt sich 301", () => {
    const e = standardEinstellungen("darts");
    expect(e.startPunkte).toBe(501);
    const t = erstelleTurnier({
      name: "x",
      sportart: "darts",
      teamNamen: ["A", "B"],
      einstellungen: { ...e, format: "gruppen", gruppenAnzahl: 1, startPunkte: 301 },
    });
    expect(startPunkte(t)).toBe(301);
  });

  it("nimmt bei alten Turnieren 501 an und gilt nur für Darts", () => {
    const alt = erstelleTurnier({
      name: "x",
      sportart: "darts",
      teamNamen: ["A", "B"],
      einstellungen: { ...standardEinstellungen("darts"), format: "gruppen", gruppenAnzahl: 1, startPunkte: undefined },
    });
    expect(startPunkte(alt)).toBe(501);
    expect(startPunkte(erstelleTurnier(eingabe(4)))).toBeNull();
    expect(standardEinstellungen("fussball").startPunkte).toBeUndefined();
  });
});

describe("501/301 pro Runde", () => {
  const t = () =>
    erstelleTurnier({
      name: "x",
      sportart: "darts",
      teamNamen: ["A", "B", "C", "D"],
      einstellungen: {
        ...standardEinstellungen("darts"),
        gruppenAnzahl: 1,
        weiterProGruppe: 4,
        startPunkte: 301,
        dartsModus: { Halbfinale: { einheit: "saetze", zumSieg: 3, startPunkte: 501 } },
      },
    });

  it("nimmt pro Runde eigene Startpunkte, sonst den Turnier-Standard", () => {
    const tu = t();
    expect(modusFuer(tu, "gruppe")?.startPunkte).toBe(301);
    expect(modusFuer(tu, "Halbfinale")?.startPunkte).toBe(501);
    expect(modusKurz(modusFuer(tu, "Halbfinale")!)).toBe("501 · Bo5 Sätze");
    expect(einheitlicheStartPunkte(tu)).toBeNull();
    expect(startPunkteText(tu)).toBe("501/301");
  });

  it("setzt alle Runden auf einen Wert und behält Legs/Sätze", () => {
    const tu = setzeStartPunkteFuerAlle(t(), 501);
    expect(einheitlicheStartPunkte(tu)).toBe(501);
    expect(startPunkteText(tu)).toBe("501");
    expect(modusFuer(tu, "Halbfinale")).toEqual({ einheit: "saetze", zumSieg: 3, startPunkte: 501 });
  });

  it("lässt eingetragene Ergebnisse beim Umstellen stehen", () => {
    const tu = t();
    const sp = tu.spiele.find((x) => x.phase === "gruppe")!;
    sp.toreHeim = 3;
    sp.toreGast = 1;
    const neu = setzeStartPunkteFuerAlle(tu, 501);
    const gleich = neu.spiele.find((x) => x.id === sp.id)!;
    expect([gleich.toreHeim, gleich.toreGast]).toEqual([3, 1]);
  });
});
