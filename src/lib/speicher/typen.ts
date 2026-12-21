import type { Turnier } from "@/lib/turnier/types";

export interface TurnierKurz {
  id: string;
  name: string;
  sportart: Turnier["sportart"];
  geaendertAm: string;
}

/** Ablage für Turniere. Lokal im Browser oder in Supabase. */
export interface Speicher {
  readonly art: "lokal" | "supabase";
  liste(): Promise<TurnierKurz[]>;
  laden(id: string): Promise<Turnier | null>;
  speichern(t: Turnier): Promise<void>;
  loeschen(id: string): Promise<void>;
  /** Meldet Änderungen am Turnier (auch aus anderen Tabs oder Geräten). */
  beobachten(id: string, rueckruf: (t: Turnier) => void): () => void;
  /** Ob dieses Gerät das Turnier bearbeiten darf. */
  darfBearbeiten(id: string): Promise<boolean>;
}

export function kurz(t: Turnier): TurnierKurz {
  return { id: t.id, name: t.name, sportart: t.sportart, geaendertAm: t.geaendertAm };
}
