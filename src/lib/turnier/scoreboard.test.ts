import { describe, expect, it } from "vitest";
import { average, boardEintragen, boardErgebnis, boardStand, liveStand, type BoardSpiel, type Dart } from "./scoreboard";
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
    expect(s.werte.heim).toEqual({ punkte: 501, darts: 9, hundertachtzig: 2, finishes: [141] });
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

  it("beendet das Spiel und liefert das Ergebnis", () => {
    const zweites = NULL + LEG;
    const p = spiel(LEG + zweites);
    expect(boardStand(p).sieger).toBe("heim");
    expect(boardErgebnis(p)).toEqual({
      toreHeim: 2,
      toreGast: 0,
      statsHeim: { average: 167, hundertachtzig: 4, finishes: [141, 141], highFinish: 141 },
      statsGast: { average: 0, hundertachtzig: 0, finishes: [], highFinish: null },
      live: null,
    });
    // Weitere Darts ändern nichts mehr
    expect(boardStand(spiel(LEG + zweites + "20")).legs.heim).toBe(2);
  });

  it("spielt Sätze als First to 3 Legs mit wechselndem Beginn", () => {
    const satz = LEG + NULL + LEG + LEG;
    const p = spiel(satz, { einheit: "saetze" });
    const s = boardStand(p);
    expect(s.saetze).toEqual({ heim: 1, gast: 0 });
    expect(s.legs).toEqual({ heim: 0, gast: 0 });
    expect(s.ereignis?.typ).toBe("satz");
    expect(s.amZug).toBe("gast");
    expect(liveStand(p, "x")).toEqual({ geraet: "x", heim: 1, gast: 0, legsHeim: 0, legsGast: 0 });
    expect(boardStand(spiel(satz + NULL + LEG + LEG + NULL + LEG, { einheit: "saetze" })).sieger).toBe("heim");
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
