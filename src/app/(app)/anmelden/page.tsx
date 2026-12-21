"use client";

import Link from "next/link";
import { useState } from "react";
import { speicher, type AnmeldeErgebnis } from "@/lib/speicher";
import { fehlerText } from "@/lib/fehler";
import { useKonto } from "@/lib/useTurnier";

export default function Anmelden() {
  const konto = useKonto();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"bereit" | "sendet" | AnmeldeErgebnis>("bereit");
  const [fehler, setFehler] = useState<string | null>(null);

  const karte = "mx-auto max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm";

  if (konto === undefined) return <p className="text-slate-500">Lädt …</p>;
  if (konto === null)
    return (
      <div className={karte}>
        <h1 className="text-xl font-bold">Anmelden</h1>
        <p className="text-slate-600">
          Diese Version speichert nur im Browser. Eine Anmeldung gibt es erst mit Supabase.
        </p>
      </div>
    );

  if (!konto.anonym && konto.email)
    return (
      <div className={karte}>
        <h1 className="text-xl font-bold">Dein Konto</h1>
        <p className="text-slate-600">
          Angemeldet als <strong>{konto.email}</strong>. Deine Turniere siehst du auf jedem Gerät,
          auf dem du dich mit dieser Adresse anmeldest.
        </p>
        <div className="flex gap-2">
          <Link
            href="/turniere"
            className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
          >
            Meine Turniere
          </Link>
          <button
            onClick={() => speicher().abmelden().catch((e) => setFehler(fehlerText(e)))}
            className="rounded-lg border border-slate-300 px-4 py-2 font-semibold hover:bg-slate-50"
          >
            Abmelden
          </button>
        </div>
        {fehler && <p className="text-sm text-red-600">{fehler}</p>}
      </div>
    );

  if (status === "verknuepft" || status === "anmeldung")
    return (
      <div className={`${karte} text-center`}>
        <div className="text-5xl">📬</div>
        <h1 className="text-xl font-bold">Schau in dein Postfach</h1>
        <p className="text-slate-600">
          Wir haben einen Link an <strong>{email}</strong> geschickt. Ein Klick darauf meldet dich
          an, auch auf einem anderen Gerät.
        </p>
        {status === "verknuepft" && (
          <p className="text-sm text-slate-500">
            Die Turniere, die du auf diesem Gerät angelegt hast, gehören dann zu deinem Konto.
          </p>
        )}
        {status === "anmeldung" && (
          <p className="text-sm text-slate-500">
            Diese Adresse hat schon ein Konto. Turniere, die du hier ohne Anmeldung angelegt hast,
            bleiben über ihren Link erreichbar, erscheinen aber nicht in deinem Konto.
          </p>
        )}
        <button onClick={() => setStatus("bereit")} className="text-sm text-emerald-700 hover:underline">
          Andere Adresse verwenden
        </button>
      </div>
    );

  const absenden = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setFehler(null);
    setStatus("sendet");
    try {
      setStatus(await speicher().anmelden(email.trim(), `${window.location.origin}/turniere`));
    } catch (e) {
      setFehler(fehlerText(e));
      setStatus("bereit");
    }
  };

  return (
    <form onSubmit={absenden} className={karte}>
      <h1 className="text-xl font-bold">Anmelden</h1>
      <p className="text-slate-600">
        Mit deiner E-Mail-Adresse siehst du deine Turniere auf allen Geräten und kannst überall
        Ergebnisse eintragen. Kein Passwort nötig, du bekommst einen Link per E-Mail.
      </p>
      <input
        type="email"
        required
        autoComplete="email"
        placeholder="name@beispiel.de"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
      />
      <button
        type="submit"
        disabled={status === "sendet"}
        className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
      >
        {status === "sendet" ? "Wird gesendet …" : "Anmeldelink schicken"}
      </button>
      {fehler && <p className="text-sm text-red-600">{fehler}</p>}
    </form>
  );
}
