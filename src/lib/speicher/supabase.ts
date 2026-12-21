import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Turnier } from "@/lib/turnier/types";
import type { AnmeldeErgebnis, Konto, Speicher, TurnierKurz } from "./typen";

interface Zeile {
  id: string;
  owner_id: string;
  name: string;
  sportart: Turnier["sportart"];
  daten: Turnier;
  geaendert_am: string;
}

/**
 * Speichert Turniere in Supabase (Tabelle `turniere`, siehe supabase/migrations).
 * Jedes Gerät meldet sich anonym an; nur der Ersteller darf ein Turnier bearbeiten,
 * lesen darf jeder mit dem Link.
 */
export class SupabaseSpeicher implements Speicher {
  readonly art = "supabase" as const;
  private client: SupabaseClient;
  private anonymeAnmeldung: Promise<string> | null = null;

  constructor(url: string, key: string) {
    this.client = createClient(url, key);
  }

  /** Liefert die Nutzer-ID und meldet das Gerät bei Bedarf anonym an. */
  private async nutzer(): Promise<string> {
    const { data } = await this.client.auth.getSession();
    if (data.session) return data.session.user.id;
    this.anonymeAnmeldung ??= (async () => {
      try {
        const { data: neu, error } = await this.client.auth.signInAnonymously();
        if (error || !neu.user) throw new Error(`Anmeldung bei Supabase fehlgeschlagen: ${error?.message}`);
        return neu.user.id;
      } finally {
        this.anonymeAnmeldung = null;
      }
    })();
    return this.anonymeAnmeldung;
  }

  async konto(): Promise<Konto> {
    const { data } = await this.client.auth.getSession();
    const user = data.session?.user;
    if (!user) return { email: null, anonym: true };
    return { email: user.email ?? null, anonym: user.is_anonymous ?? !user.email };
  }

  async anmelden(email: string, zurueckZu: string): Promise<AnmeldeErgebnis> {
    const { data } = await this.client.auth.getSession();
    if (data.session?.user.is_anonymous) {
      // E-Mail an das Gerätekonto hängen: Turniere bleiben erhalten.
      const { error } = await this.client.auth.updateUser({ email }, { emailRedirectTo: zurueckZu });
      if (!error) return "verknuepft";
      if (!/already|registered|exists/i.test(error.message) && error.code !== "email_exists") throw error;
    }
    const { error } = await this.client.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: zurueckZu },
    });
    if (error) throw error;
    return "anmeldung";
  }

  async abmelden() {
    const { error } = await this.client.auth.signOut();
    if (error) throw error;
  }

  kontoBeobachten(rueckruf: () => void) {
    const { data } = this.client.auth.onAuthStateChange((ereignis) => {
      if (ereignis !== "TOKEN_REFRESHED") setTimeout(rueckruf, 0);
    });
    return () => data.subscription.unsubscribe();
  }

  async liste(): Promise<TurnierKurz[]> {
    const uid = await this.nutzer();
    const { data, error } = await this.client
      .from("turniere")
      .select("id, name, sportart, geaendert_am")
      .eq("owner_id", uid)
      .order("geaendert_am", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((z) => ({
      id: z.id,
      name: z.name,
      sportart: z.sportart,
      geaendertAm: z.geaendert_am,
    }));
  }

  async laden(id: string) {
    const { data, error } = await this.client
      .from("turniere")
      .select("daten")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return (data?.daten as Turnier | undefined) ?? null;
  }

  async speichern(t: Turnier) {
    const owner_id = await this.nutzer();
    const zeile: Omit<Zeile, "owner_id"> & { owner_id?: string } = {
      id: t.id,
      name: t.name,
      sportart: t.sportart,
      daten: t,
      geaendert_am: t.geaendertAm,
    };
    const vorhanden = await this.client.from("turniere").select("id").eq("id", t.id).maybeSingle();
    const { error } = vorhanden.data
      ? await this.client.from("turniere").update(zeile).eq("id", t.id)
      : await this.client.from("turniere").insert({ ...zeile, owner_id });
    if (error) throw error;
  }

  async loeschen(id: string) {
    await this.nutzer();
    const { error } = await this.client.from("turniere").delete().eq("id", id);
    if (error) throw error;
  }

  beobachten(id: string, rueckruf: (t: Turnier) => void) {
    const kanal = this.client
      .channel(`turnier-${id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "turniere", filter: `id=eq.${id}` },
        (payload) => rueckruf((payload.new as Zeile).daten),
      )
      .subscribe();
    return () => {
      this.client.removeChannel(kanal);
    };
  }

  async darfBearbeiten(id: string) {
    const { data } = await this.client.auth.getSession();
    if (!data.session) return false;
    const { data: zeile } = await this.client
      .from("turniere")
      .select("owner_id")
      .eq("id", id)
      .maybeSingle();
    return zeile?.owner_id === data.session.user.id;
  }
}
