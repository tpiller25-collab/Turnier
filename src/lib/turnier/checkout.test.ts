import { describe, expect, it } from "vitest";
import { checkoutTabelle, checkoutWeg, wegText } from "./checkout";
import { boardStand, wert, type BoardSpiel, type Dart } from "./scoreboard";

const regeln = (out: "single" | "double", nurSingle = true): Pick<BoardSpiel, "modus" | "nurSingle"> => ({
  modus: { einheit: "legs", zumSieg: 1, startPunkte: 501, out },
  nurSingle,
});

const FELDER: Dart[] = [
  ...Array.from({ length: 20 }, (_, i) => ([1, 2, 3] as const).map((mal) => ({ feld: i + 1, mal }))).flat(),
  { feld: 25, mal: 1 },
  { feld: 25, mal: 2 },
];

/** Alle Reste, die mit so vielen Darts überhaupt zu schaffen sind. */
function machbar(darts: number, ende: (d: Dart) => boolean): Set<number> {
  const alle = new Set(FELDER.filter(ende).map(wert));
  for (let i = 1; i < darts; i++) for (const r of [...alle]) for (const d of FELDER) alle.add(r + wert(d));
  return alle;
}

describe("checkoutWeg", () => {
  const faelle = [
    { name: "Double Out", r: regeln("double"), ende: (d: Dart) => d.mal === 2 },
    { name: "Single Out", r: regeln("single"), ende: (d: Dart) => d.mal === 1 },
    { name: "Single Out nach alter Regel", r: regeln("single", false), ende: () => true },
  ];
  for (const { name, r, ende } of faelle)
    for (const darts of [1, 2, 3])
      it(`${name}, ${darts} Darts: jeder machbare Rest hat einen gültigen Weg`, () => {
        const ziele = machbar(darts, ende);
        for (let rest = 1; rest <= 180; rest++) {
          const weg = checkoutWeg(rest, darts, r);
          expect(!!weg, `Rest ${rest}`).toBe(ziele.has(rest));
          if (!weg) continue;
          expect(weg.length).toBeLessThanOrEqual(darts);
          // Das Scoreboard selbst muss den Weg als gewonnenes Leg werten
          const stand = boardStand({
            ...r,
            modus: { ...r.modus, startPunkte: rest as 501 },
            heimId: "h",
            gastId: "g",
            starter: "heim",
            darts: weg,
          });
          expect(stand.sieger, `Rest ${rest}: ${wegText(weg)}`).toBe("heim");
        }
      });

  it("nimmt die üblichen Wege", () => {
    const text = (rest: number, darts: number, out: "single" | "double") =>
      wegText(checkoutWeg(rest, darts, regeln(out)) ?? []);
    expect(text(170, 3, "double")).toBe("T20 T20 Bull");
    expect(text(50, 3, "double")).toBe("18 D16");
    expect(text(50, 1, "double")).toBe("Bull");
    expect(text(110, 2, "double")).toBe("T20 Bull");
    expect(text(40, 3, "single")).toBe("20 20");
    expect(text(60, 3, "single")).toBe("20 20 20");
    expect(text(60, 2, "single")).toBe("T19 3");
  });

  it("Tabelle reicht von 170 bis 2, bei Single Out von 145 bis 1", () => {
    const enden = (out: "single" | "double") => {
      const t = checkoutTabelle(regeln(out));
      return [t[0].rest, t.at(-1)!.rest, t.length];
    };
    expect(enden("double")).toEqual([170, 2, 162]);
    expect(enden("single").slice(0, 2)).toEqual([145, 1]);
  });
});
