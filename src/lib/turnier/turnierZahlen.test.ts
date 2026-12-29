import { describe, expect, it } from "vitest";
import { erstelleTurnier, standardEinstellungen } from "./generator";
import { boardErgebnis, type BoardSpiel, type Dart } from "./scoreboard";
import { turnierZahlen } from "./turnierZahlen";

const d = (feld: number, mal: Dart["mal"] = 1): Dart => ({ feld, mal });
const T20 = d(20, 3);

describe("turnierZahlen", () => {
  it("zählt Pfeile je Feld und Board, auch wenn älteren Spielen die Felder fehlen", () => {
    const t = erstelleTurnier({
      name: "Zahlen",
      sportart: "darts",
      teamNamen: ["Anna", "Ben", "Carla"],
      einstellungen: { ...standardEinstellungen("darts"), format: "gruppen", gruppenAnzahl: 1 },
    });
    expect(turnierZahlen(t)).toBeNull();
    const partie: BoardSpiel = {
      heimId: "h",
      gastId: "g",
      modus: { einheit: "legs", zumSieg: 1 },
      starter: "heim",
      // 9-Darter gegen zwei Aufnahmen mit 25, Bullseye und daneben
      darts: [T20, T20, T20, d(25), d(25, 2), d(0), T20, T20, T20, d(1), d(1), d(1), T20, d(19, 3), d(12, 2)],
    };
    const [a, b] = t.spiele;
    Object.assign(a, boardErgebnis(partie), { feld: 0 });
    expect(a.statsHeim!.wuerfe!.felder).toEqual({ T20: 7, T19: 1, D12: 1 });
    // Passt in die Grenze der Datenbank (4000 Zeichen), auch wenn jedes Feld getroffen wurde
    const alle = Array.from({ length: 20 }, (_, i) => [1, 2, 3].map((m) => [`${"SDT"[m - 1]}${i + 1}`, 99])).flat();
    const voll = { ...a.statsHeim!, wuerfe: { ...a.statsHeim!.wuerfe!, felder: Object.fromEntries(alle) } };
    expect(JSON.stringify({ ...boardErgebnis(partie), statsHeim: voll, statsGast: voll }).length).toBeLessThan(3000);

    Object.assign(b, structuredClone(boardErgebnis(partie)), { feld: 1 });
    delete b.statsHeim!.wuerfe!.felder;
    delete b.statsGast!.wuerfe!.felder;
    const z = turnierZahlen(t)!;
    expect(z.wuerfe.darts).toBe(30);
    expect(z.wuerfe.felder).toEqual({ T20: 7, T19: 1, D12: 1, S25: 1, D25: 1, "0": 1, S1: 3 });
    expect(z.mitFeld).toBe(15);
    expect(z.boards.map((x) => x.darts)).toEqual([15, 15]);
    expect(z.ziele.reduce((n, x) => n + x.darts, 0)).toBe(30);
    expect(z.ziele[0]).toEqual({ name: "Triple 20", darts: 14 });
    expect(z.hundertachtzig).toBe(4);
    expect(z.auszeichnungen.find((x) => x.titel === "Kürzestes Leg")?.wert).toBe("9 Pfeile");
  });
});
