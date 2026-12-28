import type { BoardSpiel } from "./turnier/scoreboard";

/** Merkt sich auf dem Gerät am Board: Zugangscode, gewähltes Board und laufende Spiele. */
const praefix = "turnierplaner:board";

function lies(schluessel: string): string | null {
  try {
    return localStorage.getItem(`${praefix}:${schluessel}`);
  } catch {
    return null;
  }
}

function schreibe(schluessel: string, wert: string | null) {
  try {
    if (wert === null) localStorage.removeItem(`${praefix}:${schluessel}`);
    else localStorage.setItem(`${praefix}:${schluessel}`, wert);
  } catch {
    // Ohne Speicher (z. B. privater Modus) läuft das Spiel trotzdem weiter
  }
}

export function geraetId(): string {
  let id = lies("geraet");
  if (!id) {
    id = Math.random().toString(36).slice(2, 12);
    schreibe("geraet", id);
  }
  return id;
}

/** Adresse fürs Board. Der Code steht hinter dem #, damit er nicht in Server-Logs landet. */
export function boardAdresse(turnierId: string, feld: number, code: string | null): string {
  return `${window.location.origin}/turnier/${turnierId}/board#b=${feld + 1}${code ? `&k=${code}` : ""}`;
}

/** Übernimmt Board und Code aus der Adresse und merkt sie sich. */
export function boardZugang(turnierId: string): { feld: number | null; code: string | null } {
  const p = new URLSearchParams(window.location.hash.slice(1));
  if (p.get("k")) schreibe(`code:${turnierId}`, p.get("k"));
  const gemerkt = lies(`feld:${turnierId}`);
  const feld = p.get("b") ? Number(p.get("b")) - 1 : gemerkt !== null ? Number(gemerkt) : null;
  return { feld: feld !== null && Number.isInteger(feld) && feld >= 0 ? feld : null, code: lies(`code:${turnierId}`) };
}

export function merkeFeld(turnierId: string, feld: number) {
  schreibe(`feld:${turnierId}`, String(feld));
  // Sonst gewinnt nach dem Neuladen wieder das Board aus dem QR-Code
  const p = new URLSearchParams(window.location.hash.slice(1));
  p.set("b", String(feld + 1));
  window.history.replaceState(window.history.state, "", `#${p}`);
}

export function ladeBoardSpiel(turnierId: string, spielId: string): BoardSpiel | null {
  try {
    return JSON.parse(lies(`spiel:${turnierId}:${spielId}`) ?? "null");
  } catch {
    return null;
  }
}

export function merkeBoardSpiel(turnierId: string, spielId: string, sp: BoardSpiel | null) {
  schreibe(`spiel:${turnierId}:${spielId}`, sp && JSON.stringify(sp));
}
