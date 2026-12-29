import type { BoardDaten } from "../turnier/scoreboard";
import type { Turnier } from "@/lib/turnier/types";

export interface TurnierKurz {
  id: string;
  name: string;
  sportart: Turnier["sportart"];
  geaendertAm: string;
}

/** Bilder als data-URL, Schlüssel ist die Team-ID. */
export type Bilder = Record<string, string>;

/** Ablage für Turniere. Lokal im Browser oder in Supabase. */
export interface Speicher {
  readonly art: "lokal" | "supabase";
  liste(): Promise<TurnierKurz[]>;
  laden(id: string): Promise<Turnier | null>;
  speichern(t: Turnier): Promise<void>;
  /**
   * Speichert neu, wenn der gespeicherte Stand noch basis ist. Hat inzwischen ein anderes Gerät
   * gespeichert, wird fn auf dessen Stand angewendet, damit nichts verloren geht.
   * Liefert den gespeicherten Stand.
   */
  aendern(basis: Turnier, neu: Turnier, fn: (t: Turnier) => Turnier): Promise<Turnier>;
  /** Trägt Daten vom Scoreboard in ein einzelnes Spiel ein. Erlaubt mit Code oder als Ersteller. */
  boardSchreiben(id: string, code: string | null, spielId: string, daten: BoardDaten): Promise<void>;
  /** Code, mit dem fremde Geräte am Board zählen dürfen. null, wenn es keinen braucht (lokal). */
  boardCode(id: string): Promise<string | null>;
  /** Bilder der Teilnehmer, unter eigener ID (Turnier.bilder.id). */
  bilderLaden(id: string): Promise<Bilder>;
  bilderSpeichern(id: string, bilder: Bilder): Promise<void>;
  /** Löscht das Turnier samt Bildern. */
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
