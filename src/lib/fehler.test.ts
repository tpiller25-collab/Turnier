import { describe, expect, it } from "vitest";
import { fehlerText } from "./fehler";

describe("fehlerText", () => {
  it("liest Supabase-Fehlerobjekte statt [object Object]", () => {
    const t = fehlerText({ message: "Could not find the table 'public.turniere' in the schema cache", code: "PGRST205" });
    expect(t).toContain("Die Tabelle „turniere“ fehlt");
    expect(t).toContain("PGRST205");
  });
  it("erkennt fehlende anonyme Anmeldung", () => {
    expect(fehlerText(new Error("Anmeldung bei Supabase fehlgeschlagen: Anonymous sign-ins are disabled"))).toContain(
      "Allow anonymous sign-ins",
    );
  });
  it("gibt unbekannte Fehler lesbar aus", () => {
    expect(fehlerText({ message: "kaputt", code: "XX" })).toBe("kaputt · Code XX");
    expect(fehlerText({ foo: 1 })).toBe('{"foo":1}');
  });
});
