import { describe, expect, it } from "vitest";
import { average, boardEintragen, boardErgebnis, boardStand, einDartFinish, liveStand, type BoardSpiel, type Dart } from "./scoreboard";
import { bestenlisten, checkoutQuote, checkoutText, first9, summiereWuerfe } from "./statistik";
import type { DartsModus, Turnier } from "./types";

/** "T20 D16 25 Bull 0" */
const darts = (text: string): Dart[] =>
  text
    .split(" ")
    .filter(Boolean)
    .map((x) => {
      if (x === "Bull") return { feld: 25, mal: 2 };
      const mal = x[0] === "T" ? 3 : x[0] === "D" ? 2 : 1;
      return { feld: Number(x.replace(/[TD]/, "")), mal };
    });

const spiel = (wuerfe: string, modus: Partial<DartsModus> = {}): BoardSpiel => ({
  heimId: "h",
  gastId: "g",
  modus: { einheit: "legs", zumSieg: 2, startPunkte: 501, out: "double", ...modus },
  starter: "heim",
  darts: darts(wuerfe),
});

const NULL = "0 0 0 ";
/** 9-Darter, der Gegner trifft nichts. */
const LEG = `T20 T20 T20 ${NULL}T20 T20 T20 ${NULL}T20 T19 D12 `;

describe("boardStand", () => {
  it("zählt herunter und wechselt nach drei Darts", () => {
    const s = boardStand(spiel("20 T20 5 1"));
    expect(s.rest).toEqual({ heim: 416, gast: 500 });
    expect(s.amZug).toBe("gast");
    expect(s.aufnahme).toHaveLength(1);
    expect(s.letzte.heim?.punkte).toBe(85);
  });

  it("wertet ein Leg mit Finish, 180ern und Average", () => {
    const s = boardStand(spiel(LEG));
    expect(s.legs).toEqual({ heim: 1, gast: 0 });
    expect(s.rest).toEqual({ heim: 501, gast: 501 });
    expect(s.werte.heim).toMatchObject({ punkte: 501, darts: 9, hundertachtzig: 2, finishes: [141] });
    expect(average(s.werte.heim)).toBe(167);
    expect(average(s.werte.gast)).toBe(0);
    // Das zweite Leg beginnt der andere
    expect(s.amZug).toBe("gast");
  });

  it("überwirft bei unter 2 Rest und bei Finish ohne Double", () => {
    const bis141 = `T20 T20 T20 ${NULL}T20 T20 T20 ${NULL}`;
    for (const w of ["T20 T20 T20", "T20 T20 20", "T20 T19 T8", "T20 T19 T12"]) {
      const s = boardStand(spiel(bis141 + w));
      expect(s.rest.heim).toBe(141);
      expect(s.ereignis?.typ).toBe("ueberworfen");
      expect(s.legs.heim).toBe(0);
      expect(s.werte.heim).toMatchObject({ punkte: 360, darts: 9 });
      expect(s.amZug).toBe("gast");
    }
  });

  it("beendet die Aufnahme beim Überwerfen sofort", () => {
    const bis40 = `T20 T20 T20 ${NULL}T20 20 1 ${NULL}`;
    const m = { startPunkte: 301 as const };
    const s = boardStand(spiel(`${bis40}T20`, m));
    expect(s.rest.heim).toBe(40);
    expect(s.ereignis?.typ).toBe("ueberworfen");
    expect(s.amZug).toBe("gast");
    const danach = boardStand(spiel(`${bis40}T20 T20`, m));
    expect(danach.rest).toEqual({ heim: 40, gast: 241 });
    expect(danach.aufnahme).toHaveLength(1);
  });

  it("lässt bei Single Out jeden Dart als Finish zu, auch von 1 Rest", () => {
    const m = { out: "single" as const, startPunkte: 301 as const, zumSieg: 1 };
    expect(boardStand(spiel(`T20 T20 T20 ${NULL}T20 T20 1`, m)).sieger).toBe("heim");
    const s = boardStand(spiel(`T20 T20 T20 ${NULL}T20 20 20 ${NULL}20 1`, m));
    expect(s.sieger).toBe("heim");
    expect(s.werte.heim.finishes).toEqual([21]);
  });

  describe("Single Out, nur Single beendet das Leg", () => {
    const m = { out: "single" as const, startPunkte: 301 as const, zumSieg: 1 };
    const nurSingle = (w: string, modus: Partial<DartsModus> = m) => boardStand({ ...spiel(w, modus), nurSingle: true });
    const auf60 = `T20 T20 T20 ${NULL}20 20 T7 ${NULL}`;
    const auf50 = `${auf60}10 0 0 ${NULL}`;

    it("wertet Triple, Double und Bullseye auf 0 als überworfen", () => {
      for (const [vorher, wurf, rest] of [
        [auf60, "T20", 60],
        [auf60, "20 D20", 60],
        [auf50, "Bull", 50],
        [auf50, "20 T10", 50],
      ] as const) {
        const s = nurSingle(vorher + wurf);
        expect(s.sieger).toBeNull();
        expect(s.ereignis?.typ).toBe("ueberworfen");
        expect(s.rest.heim).toBe(rest);
        expect(s.amZug).toBe("gast");
        expect(s.werte.heim.checkouts).toBe(0);
      }
    });

    it("beendet das Leg mit einem Single oder der 25", () => {
      expect(nurSingle(`${auf60}20 20 20`)).toMatchObject({ sieger: "heim", werte: { heim: { finishes: [60], checkoutDarts: 1 } } });
      expect(nurSingle(`${auf60}T10 D5 20`).sieger).toBe("heim");
      expect(nurSingle(`${auf50}25 25`).sieger).toBe("heim");
      expect(nurSingle(`${auf50}20 T9 0 ${NULL}1`)).toMatchObject({ sieger: null, rest: { heim: 2 } });
      expect(nurSingle(`${auf50}20 T9 0 ${NULL}1 2`).sieger).toBe("heim");
    });

    it("ändert Double Out und schon begonnene Spiele nicht", () => {
      expect(nurSingle(LEG, { zumSieg: 1 }).sieger).toBe("heim");
      expect(boardStand(spiel(`${auf60}T20`, m)).sieger).toBe("heim");
    });
  });

  it("beendet das Spiel und liefert das Ergebnis", () => {
    const zweites = NULL + LEG;
    const p = spiel(LEG + zweites);
    expect(boardStand(p).sieger).toBe("heim");
    expect(boardErgebnis(p)).toMatchObject({
      toreHeim: 2,
      toreGast: 0,
      statsHeim: { average: 167, hundertachtzig: 4, finishes: [141, 141], highFinish: 141 },
      statsGast: { average: 0, hundertachtzig: 0, finishes: [], highFinish: null },
      live: null,
    });
    // Weitere Darts ändern nichts mehr
    expect(boardStand(spiel(LEG + zweites + "20")).legs.heim).toBe(2);
  });

  it("erfasst First 9, Checkout-Darts, Aufnahmen und Treffer", () => {
    // 301: 140, 100 (Rest 61), T7 (40), D20 daneben, 20 (Rest 20), D10
    const p = spiel(`T20 T20 20 0 0 0 T20 20 20 0 25 0 T7 0 20 0 0 0 D10`, { startPunkte: 301 });
    const w = boardStand(p).werte;
    expect(w.heim).toEqual({
      darts: 10,
      felder: { "0": 1, D10: 1, S20: 4, T20: 3, T7: 1 },
      punkte: 301,
      first9Darts: 9,
      first9Punkte: 281,
      ab60: 0,
      ab100: 1,
      ab140: 1,
      hoechsteAufnahme: 140,
      checkoutDarts: 3,
      checkouts: 1,
      bestesLeg: 10,
      triple: 4,
      triple20: 3,
      bull: 0,
      daneben: 1,
      hundertachtzig: 0,
      finishes: [20],
    });
    expect(w.gast).toMatchObject({ bull: 1, daneben: 8, bestesLeg: null, checkoutDarts: 0 });
    expect(first9(w.heim)).toBe(93.67);
    expect(checkoutQuote(w.heim)).toBe(33);
    expect(checkoutText({ wuerfe: w.heim })).toBe("33\u00a0%\u00a0(1/3)");
    expect(checkoutText({ wuerfe: w.gast })).toBeNull();
    expect(checkoutText({ average: 50 })).toBeNull();
  });

  it("rechnet mehrere Spiele zusammen", () => {
    const a = boardErgebnis(spiel(LEG)).statsHeim!.wuerfe!;
    const b = { ...a, bestesLeg: null, hoechsteAufnahme: 60, darts: 1 };
    expect(summiereWuerfe([a, undefined, b])).toMatchObject({ darts: 10, bestesLeg: 9, hoechsteAufnahme: 180, triple20: 14 });
    expect(summiereWuerfe([undefined])).toBeNull();
  });

  it("listet 60er, 100er, 140er und 180er je Spieler", () => {
    const e = boardErgebnis(spiel(LEG + NULL + LEG));
    const turnier = {
      sportart: "darts",
      teams: [{ id: "h", name: "H" }, { id: "g", name: "G" }],
      gruppen: [],
      spiele: [{ id: "s", heim: { typ: "team", teamId: "h" }, gast: { typ: "team", teamId: "g" }, ...e }],
    } as unknown as Turnier;
    const b = bestenlisten(turnier);
    // Je Leg zweimal 180 und das 141er-Finish
    expect(b.aufnahmen).toEqual([
      { teamId: "h", ab60: 0, ab100: 0, ab140: 2, hundertachtzig: 4 },
      { teamId: "g", ab60: 0, ab100: 0, ab140: 0, hundertachtzig: 0 },
    ]);
    // Nur von Hand eingetragene 180er: ohne Scoreboard keine Tabelle
    const vonHand = { ...turnier, spiele: [{ ...turnier.spiele[0], statsHeim: { hundertachtzig: 2 }, statsGast: undefined }] };
    expect(bestenlisten(vonHand as Turnier).aufnahmen).toEqual([]);
    expect(b.bestesLeg).toMatchObject([{ teamId: "h", wert: 9 }]);
  });

  it("erkennt, wann ein Dart zum Finish reicht", () => {
    const n = (out: boolean) => Array.from({ length: 180 }, (_, i) => i + 1).filter((r) => einDartFinish(r, out));
    expect(n(true)).toHaveLength(21);
    expect(n(false)).toEqual(expect.arrayContaining([1, 25, 50, 57, 60]));
    expect(n(false)).not.toContain(23);
    expect(n(false)).not.toContain(59);
    const single = Array.from({ length: 180 }, (_, i) => i + 1).filter((r) => einDartFinish(r, false, true));
    expect(single).toEqual([...Array.from({ length: 20 }, (_, i) => i + 1), 25]);
  });

  it("spielt Sätze als First to 3 Legs mit wechselndem Beginn", () => {
    const satz = LEG + NULL + LEG + LEG;
    const p = spiel(satz, { einheit: "saetze" });
    const s = boardStand(p);
    expect(s.saetze).toEqual({ heim: 1, gast: 0 });
    expect(s.legs).toEqual({ heim: 0, gast: 0 });
    expect(s.ereignis?.typ).toBe("satz");
    expect(s.amZug).toBe("gast");
    expect(liveStand(p, "x")).toEqual({
      geraet: "x", heim: 1, gast: 0, legsHeim: 0, legsGast: 0, restHeim: 501, restGast: 501, amZug: "gast",
    });
    expect(boardStand(spiel(satz + NULL + LEG + LEG + NULL + LEG, { einheit: "saetze" })).sieger).toBe("heim");
  });
});

describe("liveStand", () => {
  const live = (w: string) => liveStand(spiel(w), "x");

  it("zeigt die Restpunkte und ändert sich erst mit der fertigen Aufnahme", () => {
    expect(live("")).toEqual({ geraet: "x", heim: 0, gast: 0, restHeim: 501, restGast: 501, amZug: "heim" });
    expect(live("T20 T20")).toEqual(live(""));
    expect(live("T20 T20 20")).toMatchObject({ restHeim: 361, restGast: 501, amZug: "gast" });
    expect(live("T20 T20 20 5 1")).toEqual(live("T20 T20 20"));
    expect(live("T20 T20 20 5 1 20")).toMatchObject({ restHeim: 361, restGast: 475, amZug: "heim" });
  });

  it("lässt den Rest beim Überwerfen stehen und beginnt nach dem Leg von vorn", () => {
    expect(live(`T20 T20 T20 ${NULL}T20 T20 T20 ${NULL}T20 T20 T20`)).toMatchObject({ restHeim: 141, amZug: "gast" });
    expect(live(LEG)).toMatchObject({ heim: 1, gast: 0, restHeim: 501, restGast: 501, amZug: "gast" });
  });
});

describe("boardEintragen", () => {
  const t = (toreHeim: number | null = null, toreGast: number | null = null) =>
    ({ spiele: [{ id: "s", toreHeim, toreGast }] }) as unknown as Turnier;

  it("trägt ein und lässt fertige Ergebnisse stehen", () => {
    expect(boardEintragen(t(), "s", { toreHeim: 2, toreGast: 1 }).spiele[0].toreHeim).toBe(2);
    expect(boardEintragen(t(2, 1), "s", { live: { geraet: "x", heim: 1, gast: 1 } }).spiele[0].live).toBeUndefined();
    expect(() => boardEintragen(t(2, 1), "s", { toreHeim: 2, toreGast: 1 })).not.toThrow();
    expect(() => boardEintragen(t(2, 0), "s", { toreHeim: 2, toreGast: 1 })).toThrow(/schon ein anderes/);
    expect(() => boardEintragen(t(), "x", {})).toThrow(/gibt es nicht/);
  });
});
