import { boardEintragen, type BoardDaten } from "../turnier/scoreboard";
import type { Turnier } from "@/lib/turnier/types";
import { kurz, type Bilder, type Speicher, type TurnierKurz } from "./typen";

const SCHLUESSEL = "turnierplaner:turniere";
const BILDER = "turnierplaner:bilder:";
const EREIGNIS = "turnierplaner:geaendert";

function alle(): Record<string, Turnier> {
  try {
    return JSON.parse(localStorage.getItem(SCHLUESSEL) ?? "{}");
  } catch {
    return {};
  }
}

function schreibe(daten: Record<string, Turnier>) {
  localStorage.setItem(SCHLUESSEL, JSON.stringify(daten));
  window.dispatchEvent(new Event(EREIGNIS));
}

/** Speichert alles im localStorage des Browsers. Ideal zum Ausprobieren ohne Server. */
export class LokalerSpeicher implements Speicher {
  readonly art = "lokal" as const;

  async liste(): Promise<TurnierKurz[]> {
    return Object.values(alle())
      .map(kurz)
      .sort((a, b) => b.geaendertAm.localeCompare(a.geaendertAm));
  }

  async laden(id: string) {
    return alle()[id] ?? null;
  }

  async speichern(t: Turnier) {
    const daten = alle();
    daten[t.id] = t;
    schreibe(daten);
  }

  async aendern(basis: Turnier, neu: Turnier, fn: (t: Turnier) => Turnier) {
    const aktuell = alle()[basis.id];
    const t = aktuell && aktuell.geaendertAm !== basis.geaendertAm ? fn(aktuell) : neu;
    await this.speichern(t);
    return t;
  }

  async boardSchreiben(id: string, _code: string | null, spielId: string, daten: BoardDaten) {
    const t = alle()[id];
    if (!t) throw new Error("Dieses Turnier gibt es nicht (mehr).");
    await this.speichern({ ...boardEintragen(t, spielId, daten), geaendertAm: new Date().toISOString() });
  }

  async boardCode() {
    return null;
  }

  async bilderLaden(id: string): Promise<Bilder> {
    return JSON.parse(localStorage.getItem(BILDER + id) ?? "{}");
  }

  async bilderSpeichern(id: string, bilder: Bilder) {
    localStorage.setItem(BILDER + id, JSON.stringify(bilder));
  }

  async loeschen(id: string) {
    const daten = alle();
    const bilder = daten[id]?.bilder;
    if (bilder) localStorage.removeItem(BILDER + bilder.id);
    delete daten[id];
    schreibe(daten);
  }

  beobachten(id: string, rueckruf: (t: Turnier) => void) {
    const pruefen = () => {
      const t = alle()[id];
      if (t) rueckruf(t);
    };
    const beiStorage = (e: StorageEvent) => {
      if (e.key === SCHLUESSEL) pruefen();
    };
    window.addEventListener("storage", beiStorage);
    window.addEventListener(EREIGNIS, pruefen);
    return () => {
      window.removeEventListener("storage", beiStorage);
      window.removeEventListener(EREIGNIS, pruefen);
    };
  }

  async darfBearbeiten(id: string) {
    return id in alle();
  }

  async konto() {
    return null;
  }

  async anmelden(): Promise<never> {
    throw new Error("Ohne Supabase gibt es keine Anmeldung.");
  }

  async abmelden() {}

  kontoBeobachten() {
    return () => {};
  }
}
