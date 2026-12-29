import { describe, expect, it } from "vitest";
import { hatErgebnis, loeseAuf, spielBereit, tabelle, teamName } from "./auswertung";
import { endstand } from "./endstand";
import { erstelleTurnier, standardEinstellungen } from "./generator";
import { planeAllePlatzierungen } from "./platzierung";
import { loseRundeAus } from "./schweizer";
import type { Einstellungen, Spiel, Turnier } from "./types";

function turnier(anzahl: number, teil: Partial<Einstellungen>): Turnier {
  return erstelleTurnier({
    name: "Cup",
    sportart: "darts",
    teamNamen: Array.from({ length: anzahl }, (_, i) => `Spieler ${i + 1}`),
    einstellungen: { ...standardEinstellungen("darts"), felder: ["Board 1", "Board 2", "Board 3"], ...teil },
  });
}
/** Spielt alle Spiele, die der Filter zulässt; Heim gewinnt. */
function spiele(t: Turnier, filter: (sp: Spiel) => boolean = () => true) {
  let sp: Spiel | undefined;
  while ((sp = t.spiele.find((s) => !hatErgebnis(s) && spielBereit(t, s) && filter(s)))) [sp.toreHeim, sp.toreGast] = [3, 1];
}
function cup() {
  const t = turnier(15, { format: "schweizer", schweizerRunden: 4, weiterProGruppe: 8 });
  for (let r = 1; r <= 4; r++) {
    loseRundeAus(t, r);
    spiele(t, (s) => s.phase === "gruppe");
  }
  return t;
}
const plaetze = (t: Turnier) => endstand(t)!.map((z) => z.platz);

describe("Endstand", () => {
  it("vergibt mit allen Platzierungsspielen jeden Platz von 1 bis 15 genau einmal", () => {
    const t = planeAllePlatzierungen(cup());
    spiele(t, (s) => s.rundenName !== "Finale");
    expect(endstand(t)).toBeNull();
    spiele(t);
    const e = endstand(t)!;
    expect(plaetze(t)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
    expect(new Set(e.map((z) => z.teamId)).size).toBe(15);
    expect(e.every((z) => z.offenBis === null)).toBe(true);
    const wer = (name: string, seite: "heim" | "gast") => loeseAuf(t, t.spiele.find((s) => s.rundenName === name)![seite]);
    const auf = (p: number) => e[p - 1].teamId;
    expect([auf(1), auf(2)]).toEqual([wer("Finale", "heim"), wer("Finale", "gast")]);
    expect([auf(3), auf(4)]).toEqual([wer("Spiel um Platz 3", "heim"), wer("Spiel um Platz 3", "gast")]);
    expect([auf(5), auf(8)]).toEqual([wer("Spiel um Platz 5", "heim"), wer("Spiel um Platz 7", "gast")]);
    expect([auf(13), auf(15)]).toEqual([wer("Spiel um Platz 13", "heim"), wer("Platz 13 bis 15, Spiel 1", "gast")]);
  });

  it("zeigt offene Platzierungsspiele als offen", () => {
    const t = planeAllePlatzierungen(cup());
    spiele(t, (s) => s.platz === undefined);
    const e = endstand(t)!;
    expect(e).toHaveLength(15);
    expect(e.filter((z) => z.platz === 5 && z.offenBis === 8)).toHaveLength(4);
    expect(e.filter((z) => z.platz === 9 && z.offenBis === 10)).toHaveLength(2);
    expect(e.filter((z) => z.platz === 13).map((z) => z.offenBis)).toEqual([14, 15, 15]);
    spiele(t, (s) => s.rundenName!.startsWith("Platz"));
    expect(endstand(t)!.filter((z) => z.platz === 7 && z.offenBis === 8)).toHaveLength(2);
    expect(endstand(t)!.at(-1)).toMatchObject({ platz: 15, offenBis: null });
  });

  it("teilt Plätze ohne Platzierungsspiele und nimmt dahinter die Tabelle", () => {
    const t = cup();
    spiele(t);
    expect(plaetze(t)).toEqual([1, 2, 3, 4, 5, 5, 5, 5, 9, 10, 11, 12, 13, 14, 15]);
    expect(endstand(t)!.slice(8).map((z) => z.teamId)).toEqual(tabelle(t, t.gruppen[0].id).slice(8).map((z) => z.teamId));
  });

  it("passt für andere Formate", () => {
    const gruppen = turnier(8, { format: "gruppen_ko", spielUmPlatz3: false });
    spiele(gruppen);
    expect(plaetze(gruppen)).toEqual([1, 2, 3, 3, 5, 5, 7, 7]);
    const ko = turnier(6, { format: "ko" });
    spiele(ko);
    expect(plaetze(ko)).toEqual([1, 2, 3, 4, 5, 5]);
    const liga = turnier(4, { format: "gruppen", gruppenAnzahl: 1 });
    spiele(liga);
    expect(plaetze(liga)).toEqual([1, 2, 3, 4]);
    expect(teamName(liga, endstand(liga)![0].teamId)).toBeTruthy();
  });
});
