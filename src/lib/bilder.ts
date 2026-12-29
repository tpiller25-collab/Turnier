"use client";

import { useEffect, useState } from "react";
import { speicher } from "./speicher";
import type { Bilder } from "./speicher";
import type { Turnier } from "./turnier/types";

const BREITE = 360;
const HOEHE = 480;

/** Vergleicht Dateinamen mit Spielernamen: "Lukas Z..jpg" passt zu "Lukas Z.". */
export function bildSchluessel(name: string): string {
  return name.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/** Ordnet Bilder nach Namen den Teilnehmern zu. Was nicht passt, bleibt übrig. */
export function ordneZu(t: Pick<Turnier, "teams">, bilder: { name: string; bild: string }[]) {
  const zugeordnet: Bilder = {};
  const uebrig: { name: string; bild: string }[] = [];
  for (const b of bilder) {
    const team = t.teams.find((x) => bildSchluessel(x.name) === bildSchluessel(b.name));
    if (team) zugeordnet[team.id] = b.bild;
    else uebrig.push(b);
  }
  return { zugeordnet, uebrig };
}

/** Verkleinert auf Hochformat 3:4. Beschnitten wird unten, damit das Gesicht bleibt. */
async function verkleinere(quelle: Blob): Promise<string> {
  const bild = await createImageBitmap(quelle);
  const faktor = Math.max(BREITE / bild.width, HOEHE / bild.height);
  const leinwand = document.createElement("canvas");
  leinwand.width = BREITE;
  leinwand.height = HOEHE;
  const ctx = leinwand.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bild, (BREITE - bild.width * faktor) / 2, 0, bild.width * faktor, bild.height * faktor);
  bild.close();
  return leinwand.toDataURL("image/jpeg", 0.82);
}

/** Liest Bilddateien oder ein Bilderpaket (JSON: Name zu Bild als data-URL). */
export async function leseBilder(dateien: File[]): Promise<{ name: string; bild: string }[]> {
  const ergebnis: { name: string; bild: string }[] = [];
  for (const datei of dateien) {
    if (datei.name.toLowerCase().endsWith(".json")) {
      for (const [name, wert] of Object.entries(JSON.parse(await datei.text()) as Record<string, unknown>)) {
        const base64 = typeof wert === "string" && /^data:image\/(?:jpeg|png|webp);base64,(.+)$/.exec(wert)?.[1];
        if (!base64) throw new Error(`Im Paket ist „${name}“ kein Bild.`);
        const bytes = Uint8Array.from(atob(base64), (z) => z.charCodeAt(0));
        ergebnis.push({ name, bild: await verkleinere(new Blob([bytes])) });
      }
    } else {
      ergebnis.push({ name: datei.name.replace(/\.[^.]+$/, ""), bild: await verkleinere(datei) });
    }
  }
  return ergebnis;
}

/** Bilder der Teilnehmer, einmal geladen und neu, sobald sie sich ändern. */
export function useBilder(turnier: Turnier | null): Bilder {
  const [bilder, setBilder] = useState<Bilder>({});
  const id = turnier?.bilder?.id;
  const stand = turnier?.bilder?.stand;
  useEffect(() => {
    if (!id) return;
    let aktiv = true;
    speicher()
      .bilderLaden(id)
      .then((b) => aktiv && setBilder(b))
      // Ohne Bilder bleibt der Endstand trotzdem vollständig
      .catch(() => {});
    return () => {
      aktiv = false;
    };
  }, [id, stand]);
  return id ? bilder : {};
}
