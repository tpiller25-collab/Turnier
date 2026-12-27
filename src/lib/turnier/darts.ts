import { SPORTARTEN } from "./sportarten";
import type { DartsModus, Format, Spiel, StartPunkte, Turnier } from "./types";

type MitModus = Pick<Turnier, "sportart" | "einstellungen">;

/** Schlüssel einer Runde: "gruppe" oder der K.-o.-Rundenname ("Halbfinale" ...). */
export function rundenSchluessel(sp: Pick<Spiel, "phase" | "rundenName">): string {
  return sp.phase === "gruppe" ? "gruppe" : (sp.rundenName ?? "K.-o.");
}

export function rundenTitel(schluessel: string, format?: Format): string {
  if (schluessel !== "gruppe") return schluessel;
  return format === "schweizer" ? "Schweizer Runden" : "Gruppenphase";
}

/** Alle Runden eines Turniers in Spielreihenfolge (Gruppenphase zuerst). */
export function dartsRunden(t: Pick<Turnier, "spiele">): string[] {
  const sortiert = [...t.spiele].sort(
    (a, b) =>
      (a.phase === "gruppe" ? 0 : 1) - (b.phase === "gruppe" ? 0 : 1) ||
      a.runde - b.runde ||
      // Spiel um Platz 3 vor dem Finale
      Number(a.rundenName === "Finale") - Number(b.rundenName === "Finale"),
  );
  return [...new Set(sortiert.map(rundenSchluessel))];
}

/** Modus einer Runde, oder null wenn die Sportart kein Darts ist. */
export function modusFuer(t: MitModus, schluessel: string): DartsModus | null {
  const standard = SPORTARTEN[t.sportart].legsZumSieg;
  if (standard === undefined) return null;
  const gespeichert = t.einstellungen.dartsModus?.[schluessel] ?? {
    einheit: "legs" as const,
    zumSieg: t.einstellungen.legsZumSieg ?? standard,
  };
  return { ...gespeichert, startPunkte: gespeichert.startPunkte ?? t.einstellungen.startPunkte ?? 501 };
}

export function modusFuerSpiel(t: MitModus, sp: Spiel): DartsModus | null {
  return modusFuer(t, rundenSchluessel(sp));
}

export function einheitName(m: DartsModus): string {
  return m.einheit === "legs" ? (m.zumSieg === 1 ? "Leg" : "Legs") : m.zumSieg === 1 ? "Satz" : "Sätze";
}

function mehrzahl(m: DartsModus): string {
  return m.einheit === "legs" ? "Legs" : "Sätze";
}

/** "First to 3 Legs (Best of 5)" */
export function modusText(m: DartsModus): string {
  return `First to ${m.zumSieg} ${einheitName(m)} (Best of ${m.zumSieg * 2 - 1})`;
}

/** Kurzform für Spielkarten: "501 · Bo5 Legs" */
export function modusKurz(m: DartsModus): string {
  return `${m.startPunkte ? `${m.startPunkte} · ` : ""}Bo${m.zumSieg * 2 - 1} ${mehrzahl(m)}`;
}

/**
 * Prüft ein eingetragenes Darts-Ergebnis: genau einer hat die nötigen Legs/Sätze,
 * der andere weniger. Liefert eine Fehlermeldung oder null.
 */
export function pruefeErgebnis(t: MitModus, sp: Spiel, heim: number, gast: number): string | null {
  const m = modusFuerSpiel(t, sp);
  if (!m) return null;
  const sieger = Math.max(heim, gast);
  const verlierer = Math.min(heim, gast);
  if (sieger !== m.zumSieg || verlierer >= m.zumSieg)
    return `${modusText(m)}: Der Sieger braucht genau ${m.zumSieg} ${einheitName(m)}, z. B. ${m.zumSieg}:${Math.max(0, m.zumSieg - 1)}.`;
  return null;
}

/** Standardmodus für neue Darts-Turniere: First to 3 Legs in allen Runden. */
export function standardModus(): DartsModus {
  return { einheit: "legs", zumSieg: SPORTARTEN.darts.legsZumSieg ?? 3 };
}

export const START_PUNKTE: StartPunkte[] = [501, 301];

/** Standard-Startpunktzahl des Turniers (501 oder 301), oder null wenn kein Darts. */
export function startPunkte(t: MitModus): StartPunkte | null {
  if (SPORTARTEN[t.sportart].legsZumSieg === undefined) return null;
  return t.einstellungen.startPunkte ?? 501;
}

/** Startpunkte über alle Runden: eine Zahl, wenn überall gleich, sonst null. */
export function einheitlicheStartPunkte(t: MitModus & Partial<Pick<Turnier, "spiele">>, runden?: string[]): StartPunkte | null {
  const liste = runden ?? (t.spiele ? dartsRunden({ spiele: t.spiele }) : []);
  if (liste.length === 0) return startPunkte(t);
  const werte = new Set(liste.map((r) => modusFuer(t, r)?.startPunkte));
  return werte.size === 1 ? ([...werte][0] ?? null) : null;
}

/** Für Kopfzeilen: "501", "301" oder "501/301", wenn die Runden verschieden sind. Null ohne Darts. */
export function startPunkteText(t: MitModus & Pick<Turnier, "spiele">): string | null {
  if (startPunkte(t) === null) return null;
  if (t.spiele.length === 0) return String(startPunkte(t));
  return String(einheitlicheStartPunkte(t) ?? "501/301");
}

/** Setzt 501/301 für alle Runden: neuer Standard, eigene Werte der Runden entfallen. */
export function setzeStartPunkteFuerAlle<T extends MitModus>(t: T, p: StartPunkte): T {
  const modus = Object.fromEntries(
    Object.entries(t.einstellungen.dartsModus ?? {}).map(([k, m]) => {
      const { startPunkte: _weg, ...rest } = m;
      void _weg;
      return [k, rest];
    }),
  );
  return { ...t, einstellungen: { ...t.einstellungen, startPunkte: p, dartsModus: modus } };
}
