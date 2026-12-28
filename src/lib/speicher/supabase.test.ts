import { describe, expect, it, vi } from "vitest";
import type { Turnier } from "../turnier/types";
import { SupabaseSpeicher } from "./supabase";

function mitAuth(session: unknown, auth: Record<string, unknown>) {
  const s = new SupabaseSpeicher("https://beispiel.supabase.co", "sb_publishable_test");
  (s as unknown as { client: unknown }).client = {
    auth: { getSession: async () => ({ data: { session } }), ...auth },
  };
  return s;
}

const anonym = { user: { id: "u1", is_anonymous: true } };

describe("SupabaseSpeicher.anmelden", () => {
  it("hängt die E-Mail an das anonyme Gerätekonto", async () => {
    const updateUser = vi.fn(async () => ({ error: null }));
    const signInWithOtp = vi.fn();
    const s = mitAuth(anonym, { updateUser, signInWithOtp });
    await expect(s.anmelden("a@b.de", "https://x/turniere")).resolves.toBe("verknuepft");
    expect(updateUser).toHaveBeenCalledWith({ email: "a@b.de" }, { emailRedirectTo: "https://x/turniere" });
    expect(signInWithOtp).not.toHaveBeenCalled();
  });

  it("schickt einen Anmeldelink, wenn die E-Mail schon ein Konto hat", async () => {
    const updateUser = vi.fn(async () => ({
      error: { message: "A user with this email address has already been registered", code: "email_exists" },
    }));
    const signInWithOtp = vi.fn(async () => ({ error: null }));
    const s = mitAuth(anonym, { updateUser, signInWithOtp });
    await expect(s.anmelden("a@b.de", "https://x/turniere")).resolves.toBe("anmeldung");
    expect(signInWithOtp).toHaveBeenCalledWith({
      email: "a@b.de",
      options: { emailRedirectTo: "https://x/turniere" },
    });
  });

  it("gibt andere Fehler weiter", async () => {
    const s = mitAuth(anonym, {
      updateUser: async () => ({ error: { message: "Email rate limit exceeded", code: "over_email_send_rate_limit" } }),
      signInWithOtp: vi.fn(),
    });
    await expect(s.anmelden("a@b.de", "x")).rejects.toMatchObject({ code: "over_email_send_rate_limit" });
  });

  it("meldet ohne Gerätekonto direkt per Link an", async () => {
    const signInWithOtp = vi.fn(async () => ({ error: null }));
    const s = mitAuth(null, { updateUser: vi.fn(), signInWithOtp });
    await expect(s.anmelden("a@b.de", "x")).resolves.toBe("anmeldung");
  });
});

describe("SupabaseSpeicher.aendern", () => {
  /** Nachgebaute Tabelle mit einer Zeile. Vor dem ersten Schreiben kommt ein anderes Gerät dazwischen. */
  function mitZeile(dazwischen: boolean) {
    const alt = { id: "t", geaendertAm: "2026-01-01T00:00:00.000Z", board: 0, name: "alt" };
    const db = { daten: alt as Record<string, unknown>, geaendert_am: alt.geaendertAm };
    if (dazwischen) {
      db.daten = { ...alt, board: 1, geaendertAm: "2026-01-01T00:00:05.000Z" };
      db.geaendert_am = "2026-01-01T00:00:05+00:00";
    }
    const from = () => ({
      update: (zeile: typeof db) => ({
        eq: () => ({
          eq: (_s: string, stand: string) => ({
            select: async () => {
              if (stand !== db.geaendert_am) return { data: [], error: null };
              Object.assign(db, { daten: zeile.daten, geaendert_am: zeile.geaendert_am });
              return { data: [{ id: "t" }], error: null };
            },
          }),
        }),
      }),
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: structuredClone(db), error: null }) }) }),
    });
    const s = mitAuth(anonym, {});
    Object.assign((s as unknown as { client: object }).client, { from });
    return { s, db, alt: alt as unknown as Turnier };
  }
  const umbenennen = (t: Turnier) => ({ ...t, name: "neu", geaendertAm: "2026-01-01T00:00:09.000Z" });

  it("speichert direkt, wenn niemand dazwischenkam", async () => {
    const { s, db, alt } = mitZeile(false);
    const neu = umbenennen(alt);
    await expect(s.aendern(alt, neu, umbenennen)).resolves.toBe(neu);
    expect(db.daten).toMatchObject({ name: "neu", board: 0 });
  });

  it("behält das Ergebnis eines anderen Geräts", async () => {
    const { s, db, alt } = mitZeile(true);
    await s.aendern(alt, umbenennen(alt), umbenennen);
    expect(db.daten).toMatchObject({ name: "neu", board: 1 });
  });
});
