import { describe, expect, it } from "vitest";
import { ablauf, aufDerScheibe, showDaten, starteShow } from "./auslosungsshow";
import { erstelleTurnier, standardEinstellungen } from "./generator";
import { loseRundeAus } from "./schweizer";
import type { Einstellungen } from "./types";

const turnier = (anzahl: number, e: Partial<Einstellungen>) =>
  erstelleTurnier({
    name: "Pally Cup",
    sportart: "darts",
    teamNamen: Array.from({ length: anzahl }, (_, i) => `Spieler ${i + 1}`),
    einstellungen: { ...standardEinstellungen("darts"), ...e },
  });
const schweizer = (anzahl: number) =>
  turnier(anzahl, { format: "schweizer", schweizerRunden: 3, weiterProGruppe: 6 });

describe("Auslosungsshow", () => {
  it("deckt jeden genau einmal auf, das Freilos zuletzt", () => {
    for (const n of [2, 3, 12, 13]) {
      const t = schweizer(n);
      expect(showDaten(t, 1)).toBeNull();
      loseRundeAus(t, 1);
      const show = showDaten(t, 1)!;
      const ids = [...show.paarungen.flatMap((p) => p.seiten), ...show.freilose].map((x) => x.id);
      expect(new Set(ids).size).toBe(n);
      expect(ids).toHaveLength(n);
      expect(show.freilose).toHaveLength(n % 2);
      for (const p of ablauf(show)) {
        const da = aufDerScheibe(show, p).map((x) => x.id);
        if (p.art !== "dreh" && p.art !== "treffer") continue;
        // Der Dart trifft nur, wer noch auf der Scheibe steht
        expect(da).toContain(show.paarungen[p.paarung].seiten[p.seite].id);
        expect(da.length).toBeGreaterThan(1);
      }
    }
  });

  it("zeigt ab Runde 2 die Bilanz und das Spitzenspiel zuletzt", () => {
    const t = loseRundeAus(schweizer(12), 1);
    for (const sp of t.spiele.filter((x) => x.phase === "gruppe" && x.runde === 1)) [sp.toreHeim, sp.toreGast] = [3, 0];
    loseRundeAus(t, 2);
    const { paarungen } = showDaten(t, 2)!;
    expect(paarungen[0].seiten.map((s) => s.bilanz)).toEqual(["0-1", "0-1"]);
    expect(paarungen.at(-1)!.seiten.map((s) => s.bilanz)).toEqual(["1-0", "1-0"]);
  });

  it("zeigt die erste K.-o.-Runde samt Freilosen, sobald sie feststeht", () => {
    const show = showDaten(turnier(13, { format: "ko" }), "ko")!;
    expect(show.titel).toBe("Achtelfinale");
    expect(show.paarungen).toHaveLength(5);
    expect(show.freilose).toHaveLength(3);
    expect(showDaten(turnier(8, { format: "gruppen_ko" }), "ko")).toBeNull();
    expect(showDaten(turnier(8, { format: "gruppen" }), "ko")).toBeNull();
  });

  it("startet jede Show später als die vorige", () => {
    const t = schweizer(4);
    t.auslosung = { start: "2099-01-01T00:00:00.000Z", runde: 1 };
    expect(starteShow(t, 2).auslosung!.start > "2099-01-01T00:00:00.000Z").toBe(true);
  });
});
