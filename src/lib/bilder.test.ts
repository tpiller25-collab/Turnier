import { describe, expect, it } from "vitest";
import { ordneZu } from "./bilder";

describe("ordneZu", () => {
  it("findet Teilnehmer über den Dateinamen und lässt Unbekannte übrig", () => {
    const teams = [
      { id: "1", name: "Döhly" },
      { id: "2", name: "Lukas Z." },
    ];
    const { zugeordnet, uebrig } = ordneZu({ teams }, [
      { name: "do\u0308hly", bild: "a" },
      { name: "Lukas_Z", bild: "b" },
      { name: "Icebox", bild: "c" },
    ]);
    expect(zugeordnet).toEqual({ "1": "a", "2": "b" });
    expect(uebrig).toEqual([{ name: "Icebox", bild: "c" }]);
  });
});
