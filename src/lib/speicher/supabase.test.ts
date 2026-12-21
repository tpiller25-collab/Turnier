import { describe, expect, it, vi } from "vitest";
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
