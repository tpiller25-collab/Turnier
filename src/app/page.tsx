import Link from "next/link";
import { AppVorschau, BaumVorschau } from "@/components/landing/Vorschau";
import { MeineTurniereHinweis } from "@/components/landing/MeineTurniereHinweis";

const SPORTARTEN = [
  { emoji: "⚽", name: "Fußball", info: "3-1-0 Punkte · Elfmeterschießen", farbe: "from-emerald-500/20" },
  { emoji: "🤾", name: "Handball", info: "2-1-0 Punkte · 7m-Werfen", farbe: "from-sky-500/20" },
  { emoji: "🏀", name: "Basketball", info: "Kein Unentschieden · Punkte", farbe: "from-orange-500/20" },
  { emoji: "🏐", name: "Volleyball", info: "Wertung nach Sätzen", farbe: "from-amber-500/20" },
  { emoji: "🎯", name: "Darts", info: "501 oder 301 · Legs und Sätze", farbe: "from-rose-500/20" },
];

const FUNKTIONEN = [
  {
    icon: "🗓️",
    titel: "Spielplan auf Knopfdruck",
    text: "Jeder gegen jeden, über alle Felder verteilt, mit Uhrzeiten. Kein Team spielt doppelt, und wenn möglich gibt es zwischen zwei Spielen eine Pause.",
  },
  {
    icon: "📊",
    titel: "Live-Tabellen",
    text: "Ergebnis eintippen, fertig. Punkte, Differenz und direkter Vergleich rechnet der Planer sofort.",
  },
  {
    icon: "🌳",
    titel: "K.-o.-Baum",
    text: "Gruppensieger über Kreuz, Freilose bei krummen Teamzahlen, Spiel um Platz 3. Der Baum füllt sich von selbst.",
  },
  {
    icon: "📺",
    titel: "Ansicht für die Halle",
    text: "Laufende und nächste Spiele, Tabellen und Turnierbaum groß auf Beamer oder Fernseher.",
  },
  {
    icon: "🔗",
    titel: "Teilen per Link",
    text: "Teams, Eltern und Fans verfolgen das Turnier am Handy, ohne App und ohne Anmeldung.",
  },
  {
    icon: "⚙️",
    titel: "Deine Regeln",
    text: "Gruppen, Weiterkommende, Spielzeit, Pausen und Punktevergabe stellst du selbst ein.",
  },
];

const SCHRITTE = [
  { nr: "1", titel: "Teams eintragen", text: "Einfach untereinander tippen oder einfügen. Auslosen geht auch." },
  { nr: "2", titel: "Modus wählen", text: "Gruppen mit Finalrunde, Schweizer System, Liga oder reines K.-o., dazu Felder und Startzeit." },
  { nr: "3", titel: "Anpfiff", text: "Ergebnisse eintragen, alle sehen Tabellen und Baum sofort aktualisiert." },
];

export default function Landingpage() {
  return (
    <div className="overflow-x-hidden bg-white">
      {/* Hero */}
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <div className="raster absolute inset-0 opacity-40" />
        <div className="absolute -left-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-emerald-500/25 blur-3xl" />
        <div className="absolute -bottom-48 right-0 h-[28rem] w-[28rem] rounded-full bg-sky-500/20 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 py-20 lg:grid-cols-[1.1fr_1fr] lg:py-28">
          <div className="min-w-0">
            <div className="mb-6 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm text-slate-300">
                Kostenlos · ohne Anmeldung
              </span>
              <MeineTurniereHinweis />
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl">
              Turniere planen.
              <br />
              <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-sky-300 bg-clip-text text-transparent">
                Ohne Zettelchaos.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-slate-300">
              Vom Hallenturnier bis zum Vereinscup: Gruppen, Spielplan mit Feldern und Uhrzeiten,
              Live-Tabelle und K.-o.-Baum in fünf Minuten.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/neu"
                className="group rounded-xl bg-emerald-500 px-6 py-3 font-semibold text-slate-950 shadow-lg shadow-emerald-500/30 transition hover:bg-emerald-400"
              >
                Turnier anlegen{" "}
                <span className="inline-block transition group-hover:translate-x-1">→</span>
              </Link>
              <a
                href="#ablauf"
                className="rounded-xl border border-white/15 px-6 py-3 font-semibold text-white hover:bg-white/5"
              >
                So funktioniert&apos;s
              </a>
            </div>
            <dl className="mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-white/10 pt-6">
              {[
                ["5", "Sportarten"],
                ["3", "Turniermodi"],
                ["∞", "Spielfelder"],
              ].map(([zahl, text]) => (
                <div key={text}>
                  <dt className="text-3xl font-bold text-white">{zahl}</dt>
                  <dd className="text-sm text-slate-400">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="min-w-0 lg:rotate-1">
            <AppVorschau />
          </div>
        </div>
      </section>

      {/* Sportarten */}
      <section className="mx-auto max-w-6xl px-4 py-20">
        <h2 className="text-center text-sm font-semibold uppercase tracking-widest text-emerald-600">
          Für deinen Sport gemacht
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-3xl font-bold tracking-tight text-slate-900">
          Die passenden Regeln sind schon eingestellt
        </p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {SPORTARTEN.map((s) => (
            <div
              key={s.name}
              className={`group relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br ${s.farbe} to-white p-6 transition hover:-translate-y-1 hover:shadow-xl`}
            >
              <div className="text-5xl transition group-hover:scale-110">{s.emoji}</div>
              <div className="mt-4 text-lg font-bold text-slate-900">{s.name}</div>
              <div className="text-sm text-slate-600">{s.info}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Funktionen */}
      <section className="bg-slate-50 py-20">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-sm font-semibold uppercase tracking-widest text-emerald-600">
            Alles drin
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-3xl font-bold tracking-tight text-slate-900">
            Du kümmerst dich ums Turnier, den Rest rechnet der Planer
          </p>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FUNKTIONEN.map((f) => (
              <div
                key={f.titel}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md"
              >
                <div className="grid h-12 w-12 place-items-center rounded-xl bg-emerald-50 text-2xl ring-1 ring-emerald-100">
                  {f.icon}
                </div>
                <h3 className="mt-4 font-bold text-slate-900">{f.titel}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Ablauf */}
      <section id="ablauf" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20">
        <h2 className="text-center text-sm font-semibold uppercase tracking-widest text-emerald-600">
          In drei Schritten
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-3xl font-bold tracking-tight text-slate-900">
          Schneller fertig als das Aufwärmen
        </p>
        <ol className="relative mt-12 grid gap-8 md:grid-cols-3">
          <div className="absolute left-0 right-0 top-7 hidden h-px bg-gradient-to-r from-transparent via-emerald-300 to-transparent md:block" />
          {SCHRITTE.map((s) => (
            <li key={s.nr} className="relative text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-xl font-bold text-white shadow-lg shadow-emerald-500/30 ring-8 ring-white">
                {s.nr}
              </div>
              <h3 className="mt-5 text-lg font-bold text-slate-900">{s.titel}</h3>
              <p className="mx-auto mt-2 max-w-xs text-sm text-slate-600">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Live-Ansicht */}
      <section className="relative overflow-hidden bg-slate-950 py-20 text-white">
        <div className="raster absolute inset-0 opacity-30" />
        <div className="absolute right-1/4 top-0 h-80 w-80 rounded-full bg-amber-500/15 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 lg:grid-cols-2">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold uppercase tracking-widest text-amber-300">
              Live in der Halle
            </h2>
            <p className="mt-3 text-3xl font-bold tracking-tight">
              Alle wissen, wer wann auf welchem Feld spielt
            </p>
            <p className="mt-4 text-slate-300">
              Die Live-Ansicht läuft auf jedem Bildschirm, aktualisiert sich selbst und zeigt
              laufende Spiele, die nächsten Paarungen, Tabellen und den Weg ins Finale. Durchsagen
              am Mikro werden seltener.
            </p>
          </div>
          <div className="min-w-0 rounded-2xl border border-white/10 bg-slate-900/70 p-4 shadow-2xl sm:p-6">
            <BaumVorschau />
          </div>
        </div>
      </section>

      {/* Abschluss */}
      <section className="mx-auto max-w-6xl px-4 py-20">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-500 via-teal-600 to-sky-700 px-8 py-14 text-center text-white shadow-2xl shadow-emerald-500/20">
          <div className="raster absolute inset-0 opacity-20" />
          <div className="relative">
            <p className="text-3xl font-bold tracking-tight sm:text-4xl">Bereit für den Anpfiff?</p>
            <p className="mx-auto mt-3 max-w-xl text-emerald-50">
              Leg dein erstes Turnier an. Es kostet nichts und dauert keine fünf Minuten.
            </p>
            <Link
              href="/neu"
              className="mt-8 inline-block rounded-xl bg-white px-7 py-3 font-semibold text-emerald-700 shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl"
            >
              Jetzt Turnier anlegen
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 py-8 text-center text-sm text-slate-500">
        🏆 Turnierplaner · Fußball, Handball, Basketball, Volleyball
      </footer>
    </div>
  );
}
