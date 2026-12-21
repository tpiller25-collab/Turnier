"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { speicher, type TurnierKurz } from "@/lib/speicher";
import { SPORTARTEN } from "@/lib/turnier/sportarten";
import { datum } from "@/lib/format";

export default function Startseite() {
  const [turniere, setTurniere] = useState<TurnierKurz[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    speicher()
      .liste()
      .then(setTurniere)
      .catch((e) => setFehler(String(e)));
  }, []);

  return (
    <div className="space-y-8">
      <section className="rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 p-8 text-white shadow-sm">
        <h1 className="text-3xl font-bold">Dein Turnier in fünf Minuten geplant</h1>
        <p className="mt-2 max-w-2xl text-emerald-50">
          Teams eintragen, Modus wählen, fertig: Gruppen, Spielplan mit Feldern und Uhrzeiten,
          Live-Tabelle und K.-o.-Baum entstehen automatisch.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          {Object.values(SPORTARTEN).map((s) => (
            <span key={s.name} className="rounded-full bg-white/15 px-3 py-1">
              {s.emoji} {s.name}
            </span>
          ))}
        </div>
        <Link
          href="/neu"
          className="mt-6 inline-block rounded-lg bg-white px-4 py-2 font-semibold text-emerald-700 hover:bg-emerald-50"
        >
          Turnier anlegen
        </Link>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Meine Turniere</h2>
        {fehler && <p className="text-red-600">{fehler}</p>}
        {turniere === null && !fehler && <p className="text-slate-500">Lädt …</p>}
        {turniere?.length === 0 && (
          <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-slate-500">
            Noch keine Turniere. Leg oben dein erstes an.
          </p>
        )}
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {turniere?.map((t) => (
            <li key={t.id}>
              <Link
                href={`/turnier/${t.id}`}
                className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-emerald-400"
              >
                <div className="text-2xl">{SPORTARTEN[t.sportart].emoji}</div>
                <div className="mt-1 font-semibold">{t.name}</div>
                <div className="text-sm text-slate-500">
                  {SPORTARTEN[t.sportart].name} · zuletzt geändert {datum(t.geaendertAm)}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
