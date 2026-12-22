import {
  anzeigeName,
  gruppeAbgeschlossen,
  hatErgebnis,
  loeseAuf,
  siegerSeite,
  tabelle,
  turnierSieger,
} from "./auswertung";
import { modusFuerSpiel, rundenSchluessel, rundenTitel } from "./darts";
import { bestenlisten, finishesVon, HIGH_FINISH_AB } from "./statistik";
import type { DartsStats, Spiel, Turnier } from "./types";

export interface AnalyseSpiel {
  spiel: Spiel;
  runde: string;
  gegnerId: string;
  eigene: number;
  gegner: number;
  gewonnen: boolean;
  einheit: "legs" | "saetze";
  stats?: DartsStats;
}

export interface KommendesSpiel {
  spiel: Spiel;
  runde: string;
  /** Gegner oder Platzhalter wie "Sieger Halbfinale 1". */
  gegner: string;
  gegnerFest: boolean;
}

export interface Platzierung {
  platz: number;
  von: number;
}

export interface SpielerAnalyse {
  teamId: string;
  /** Kurzfazit, z. B. "Turniersieger" oder "Aus im Viertelfinale". */
  abschneiden: string;
  gruppe: { name: string; platz: number; von: number } | null;
  spiele: AnalyseSpiel[];
  /** Noch offene Spiele, in denen der Spieler schon feststeht. */
  kommende: KommendesSpiel[];
  siege: number;
  niederlagen: number;
  legs: { gewonnen: number; verloren: number };
  saetze: { gewonnen: number; verloren: number };
  average: { schnitt: number; bester: number; schlechtester: number; spiele: number } | null;
  hundertachtzig: number;
  finishes: number[];
  highFinishes: number;
  rang: { average: Platzierung | null; hundertachtzig: Platzierung | null; highFinish: Platzierung | null };
}

function rang<T extends { teamId: string }>(liste: T[], id: string): Platzierung | null {
  const i = liste.findIndex((z) => z.teamId === id);
  return i < 0 ? null : { platz: i + 1, von: liste.length };
}

/** Persönliche Auswertung eines Spielers aus Ergebnissen und eingetragenen Statistiken. */
export function spielerAnalyse(t: Turnier, teamId: string): SpielerAnalyse {
  const spiele: AnalyseSpiel[] = [];
  for (const sp of t.spiele) {
    if (!hatErgebnis(sp)) continue;
    const heimId = loeseAuf(t, sp.heim);
    const gastId = loeseAuf(t, sp.gast);
    const istHeim = heimId === teamId;
    if (!istHeim && gastId !== teamId) continue;
    const seite = siegerSeite(sp);
    spiele.push({
      spiel: sp,
      runde: rundenText(t, sp),
      gegnerId: (istHeim ? gastId : heimId)!,
      eigene: istHeim ? sp.toreHeim! : sp.toreGast!,
      gegner: istHeim ? sp.toreGast! : sp.toreHeim!,
      gewonnen: seite === (istHeim ? "heim" : "gast"),
      einheit: modusFuerSpiel(t, sp)?.einheit ?? "legs",
      stats: istHeim ? sp.statsHeim : sp.statsGast,
    });
  }
  spiele.sort((a, b) => a.spiel.beginn.localeCompare(b.spiel.beginn));

  const kommende: KommendesSpiel[] = [];
  for (const sp of t.spiele) {
    if (hatErgebnis(sp)) continue;
    const istHeim = loeseAuf(t, sp.heim) === teamId;
    if (!istHeim && loeseAuf(t, sp.gast) !== teamId) continue;
    const g = anzeigeName(t, istHeim ? sp.gast : sp.heim);
    kommende.push({ spiel: sp, runde: rundenText(t, sp), gegner: g.name, gegnerFest: g.fest });
  }
  kommende.sort((a, b) => a.spiel.beginn.localeCompare(b.spiel.beginn));

  const summe = (e: "legs" | "saetze", k: "eigene" | "gegner") =>
    spiele.filter((s) => s.einheit === e).reduce((n, s) => n + s[k], 0);
  const averages = spiele.map((s) => s.stats?.average).filter((a): a is number => a != null);
  const finishes = spiele.flatMap((s) => finishesVon(s.stats)).sort((a, b) => b - a);
  const listen = bestenlisten(t);

  // Gruppenplatz
  let gruppe: SpielerAnalyse["gruppe"] = null;
  const g = t.gruppen.find((x) => x.teamIds.includes(teamId));
  if (g) {
    const tab = tabelle(t, g.id);
    gruppe = { name: g.name, platz: tab.findIndex((z) => z.teamId === teamId) + 1, von: tab.length };
  }

  return {
    teamId,
    abschneiden: abschneiden(t, teamId, spiele, gruppe, g ? gruppeAbgeschlossen(t, g.id) : false),
    gruppe,
    spiele,
    kommende,
    siege: spiele.filter((s) => s.gewonnen).length,
    niederlagen: spiele.filter((s) => !s.gewonnen).length,
    legs: { gewonnen: summe("legs", "eigene"), verloren: summe("legs", "gegner") },
    saetze: { gewonnen: summe("saetze", "eigene"), verloren: summe("saetze", "gegner") },
    average: averages.length
      ? {
          schnitt: Math.round((averages.reduce((a, b) => a + b, 0) / averages.length) * 100) / 100,
          bester: Math.max(...averages),
          schlechtester: Math.min(...averages),
          spiele: averages.length,
        }
      : null,
    hundertachtzig: spiele.reduce((n, s) => n + (s.stats?.hundertachtzig ?? 0), 0),
    finishes,
    highFinishes: finishes.filter((f) => f >= HIGH_FINISH_AB).length,
    rang: {
      average: rang(listen.average, teamId),
      hundertachtzig: rang(listen.hundertachtzig, teamId),
      highFinish: rang(listen.highFinish, teamId),
    },
  };
}

function rundenText(t: Turnier, sp: Spiel): string {
  return sp.phase === "gruppe"
    ? `Gruppe ${t.gruppen.find((g) => g.id === sp.gruppeId)?.name ?? ""}`
    : rundenTitel(rundenSchluessel(sp));
}

function abschneiden(
  t: Turnier,
  id: string,
  spiele: AnalyseSpiel[],
  gruppe: SpielerAnalyse["gruppe"],
  gruppeFertig: boolean,
): string {
  if (turnierSieger(t) === id) return "Turniersieger 🏆";
  const ko = spiele.filter((s) => s.spiel.phase === "ko");
  const letztes = ko[ko.length - 1];
  if (letztes) {
    const r = letztes.spiel.rundenName;
    if (r === "Finale") return letztes.gewonnen ? "Turniersieger 🏆" : "Finalist, Platz 2 🥈";
    if (r === "Spiel um Platz 3") return letztes.gewonnen ? "Platz 3 🥉" : "Platz 4";
    if (!letztes.gewonnen) return `Aus im ${r}`;
    return "Noch im Turnier, weiter in der K.-o.-Runde";
  }
  if (gruppe) {
    const weiter = t.einstellungen.format === "gruppen_ko" ? t.einstellungen.weiterProGruppe : null;
    if (gruppeFertig && weiter !== null && gruppe.platz > weiter)
      return `In der Gruppenphase ausgeschieden (Platz ${gruppe.platz})`;
    if (gruppeFertig && t.einstellungen.format === "gruppen") return `Platz ${gruppe.platz} in Gruppe ${gruppe.name}`;
    if (gruppeFertig && weiter !== null) return `Gruppe ${gruppe.name} als ${gruppe.platz}. überstanden`;
  }
  return spiele.length ? "Turnier läuft noch" : "Noch kein Spiel gespielt";
}
