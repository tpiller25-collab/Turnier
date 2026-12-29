"use client";

import { useState } from "react";
import { leseBilder, ordneZu, useBilder } from "@/lib/bilder";
import { fehlerText } from "@/lib/fehler";
import { speicher } from "@/lib/speicher";
import { neueId } from "@/lib/turnier/generator";
import { SPORTARTEN } from "@/lib/turnier/sportarten";
import type { Turnier } from "@/lib/turnier/types";

const knopf = "cursor-pointer rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700";

/** Bilder der Teilnehmer für den Endstand hochladen und zuordnen. */
export function BilderSteuerung({
  turnier,
  aendern,
}: {
  turnier: Turnier;
  aendern: (fn: (t: Turnier) => Turnier) => Promise<void>;
}) {
  const bilder = useBilder(turnier);
  const [uebrig, setUebrig] = useState<{ name: string; bild: string }[]>([]);
  const [laedt, setLaedt] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const wer = SPORTARTEN[turnier.sportart].teilnehmer;

  const sichern = async (neu: Record<string, string | null>) => {
    const id = turnier.bilder?.id ?? neueId();
    // Vom gespeicherten Stand ausgehen, falls die Anzeige noch lädt
    const alt = turnier.bilder ? await speicher().bilderLaden(id) : {};
    const alle = Object.fromEntries(
      Object.entries({ ...alt, ...neu }).filter((e): e is [string, string] => e[1] !== null),
    );
    await speicher().bilderSpeichern(id, alle);
    await aendern((t) => ({ ...t, bilder: { id, stand: new Date().toISOString() } }));
  };
  const ausfuehren = async (aktion: () => Promise<void>) => {
    setLaedt(true);
    setFehler(null);
    try {
      await aktion();
    } catch (e) {
      setFehler(`Das hat nicht geklappt: ${fehlerText(e)}`);
    } finally {
      setLaedt(false);
    }
  };
  const mehrere = (dateien: File[]) =>
    ausfuehren(async () => {
      const { zugeordnet, uebrig: rest } = ordneZu(turnier, await leseBilder(dateien));
      if (Object.keys(zugeordnet).length) await sichern(zugeordnet);
      setUebrig(rest);
    });

  const dateiwahl = (text: string, klasse: string, wahl: (d: File[]) => void, mehrfach: boolean, label?: string) => (
    <label className={`${klasse} ${laedt ? "pointer-events-none opacity-50" : ""}`}>
      {text}
      <input
        type="file"
        className="sr-only"
        aria-label={label}
        disabled={laedt}
        multiple={mehrfach}
        accept={mehrfach ? "image/*,.json,application/json" : "image/*"}
        onChange={(ev) => {
          const dateien = [...(ev.target.files ?? [])];
          ev.target.value = "";
          if (dateien.length) wahl(dateien);
        }}
      />
    </label>
  );

  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold">Bilder</h2>
      <p className="text-sm text-slate-600">
        Erscheinen im Endstand. Heißt eine Datei wie der {wer.einzahl}, wird sie automatisch zugeordnet. Jeder mit dem
        Link zum Turnier kann die Bilder sehen.
      </p>
      <div className="flex items-center gap-3">
        {dateiwahl("Bilder oder Bilderpaket wählen", knopf, mehrere, true)}
        {laedt && <span className="text-sm text-slate-500">Speichert …</span>}
      </div>
      {fehler && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{fehler}</p>}
      {uebrig.length > 0 && (
        <div className="space-y-2 rounded-lg bg-amber-50 p-3">
          <p className="text-sm font-semibold text-amber-950">Zu wem gehören diese Bilder?</p>
          {uebrig.map((b) => (
            <div key={b.name} className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={b.bild} alt="" className="h-16 w-12 rounded object-cover object-top" />
              <span className="min-w-0 flex-1 truncate">{b.name}</span>
              <select
                aria-label={`${b.name} zuordnen`}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1.5"
                value=""
                disabled={laedt}
                onChange={(ev) => {
                  const teamId = ev.target.value;
                  ausfuehren(async () => {
                    await sichern({ [teamId]: b.bild });
                    setUebrig((alle) => alle.filter((x) => x !== b));
                  });
                }}
              >
                <option value="">Auswählen …</option>
                {turnier.teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                    {bilder[t.id] ? " (hat schon ein Bild)" : ""}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {turnier.teams.map((t) => (
          <li key={t.id} className="flex items-center gap-3 rounded-lg border border-slate-200 p-2 text-sm">
            {bilder[t.id] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={bilder[t.id]} alt="" className="h-16 w-12 rounded object-cover object-top" />
            ) : (
              <span className="h-16 w-12 rounded bg-slate-100" />
            )}
            <span className="min-w-0 flex-1 truncate font-medium">{t.name}</span>
            {dateiwahl(
              bilder[t.id] ? "Ändern" : "Bild wählen",
              "cursor-pointer text-emerald-700 underline",
              (d) => ausfuehren(async () => sichern({ [t.id]: (await leseBilder(d))[0].bild })),
              false,
              `Bild für ${t.name} wählen`,
            )}
            {bilder[t.id] && (
              <button
                className="text-slate-500 underline"
                aria-label={`Bild von ${t.name} entfernen`}
                disabled={laedt}
                onClick={() => ausfuehren(() => sichern({ [t.id]: null }))}
              >
                Entfernen
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
