import type { Speicher } from "./typen";
import { LokalerSpeicher } from "./lokal";
import { SupabaseSpeicher } from "./supabase";

let instanz: Speicher | null = null;

export function speicher(): Speicher {
  if (!instanz) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    instanz = url && key ? new SupabaseSpeicher(url, key) : new LokalerSpeicher();
  }
  return instanz;
}

export type { AnmeldeErgebnis, Bilder, Konto, Speicher, TurnierKurz } from "./typen";
export { kurz } from "./typen";
