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
  /** Angemeldetes Konto. null, wenn dieser Speicher keine Konten kennt (lokal). */
  konto(): Promise<Konto | null>;
  /** Schickt einen Anmeldelink per E-Mail. */
  anmelden(email: string, zurueckZu: string): Promise<AnmeldeErgebnis>;
  abmelden(): Promise<void>;
  /** Meldet An- und Abmeldungen. */
  kontoBeobachten(rueckruf: () => void): () => void;
}

export interface Konto {
  email: string | null;
  /** Automatisch angelegtes Konto ohne E-Mail, gilt nur auf diesem Gerät. */
  anonym: boolean;
}

/**
 * verknuepft: Das Gerätekonto bekommt die E-Mail, alle Turniere bleiben erhalten.
 * anmeldung: Die E-Mail gehört schon zu einem Konto, der Link meldet dort an.
 */
export type AnmeldeErgebnis = "verknuepft" | "anmeldung";

export function kurz(t: Turnier): TurnierKurz {
  return { id: t.id, name: t.name, sportart: t.sportart, geaendertAm: t.geaendertAm };
}
