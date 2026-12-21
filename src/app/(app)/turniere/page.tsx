"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { speicher, type TurnierKurz } from "@/lib/speicher";
import { fehlerText } from "@/lib/fehler";
import { SPORTARTEN } from "@/lib/turnier/sportarten";
import { datum } from "@/lib/format";
import { useKonto } from "@/lib/useTurnier";

export default function MeineTurniere() {
  const [turniere, setTurniere] = useState<TurnierKurz[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const konto = useKonto();

  // Nach An- oder Abmeldung neu laden, die Liste hängt am Konto
  useEffect(() => {
    speicher()
      .liste()
      .then(setTurniere)
      .catch((e) => setFehler(fehlerText(e)));
  }, [konto?.email, konto?.anonym]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Meine Turniere</h1>
        <Link
          href="/neu"
          className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          + Neues Turnier
        </Link>
      </div>
      {konto?.anonym && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-sky-50 p-4 text-sm text-sky-900 ring-1 ring-sky-100">
          <span>
            Du bist nicht angemeldet. Hier stehen nur Turniere, die du auf diesem Gerät angelegt hast.
          </span>
          <Link href="/anmelden" className="font-semibold text-sky-700 hover:underline">
            Anmelden, um sie überall zu sehen →
          </Link>
        </div>
      )}
      {fehler && <p className="text-red-600">{fehler}</p>}
      {turniere === null && !fehler && <p className="text-slate-500">Lädt …</p>}
      {turniere?.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
          <p>Noch keine Turniere.</p>
          <Link href="/neu" className="mt-2 inline-block font-semibold text-emerald-700 hover:underline">
            Jetzt das erste anlegen
          </Link>
        </div>
      )}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {turniere?.map((t) => (
          <li key={t.id}>
            <Link
              href={`/turnier/${t.id}`}
              className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md"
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
    </div>
  );
}
