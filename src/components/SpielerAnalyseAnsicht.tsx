"use client";

import { useState } from "react";
import { teamName } from "@/lib/turnier/auswertung";
import { uhrzeit } from "@/lib/format";
import { spielerAnalyse, type Platzierung } from "@/lib/turnier/analyse";
import { checkoutQuote, checkoutText, finishesVon, first9, HIGH_FINISH_AB } from "@/lib/turnier/statistik";
import type { Turnier } from "@/lib/turnier/types";

const zahl = (n: number, stellen = 0) =>
  n.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: 2 });

/** Persönliche Turnier-Auswertung für einen ausgewählten Spieler. */
export function SpielerAnalyseAnsicht({ turnier }: { turnier: Turnier }) {
  const spieler = [...turnier.teams].sort((a, b) => a.name.localeCompare(b.name, "de"));
  const [id, setId] = useState(spieler[0]?.id ?? "");
  if (!id) return null;

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">Spieleranalyse</h2>
        <select
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          value={id}
          onChange={(e) => setId(e.target.value)}
          aria-label="Spieler für die Analyse"
        >
          {spieler.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      <SpielerKarte turnier={turnier} teamId={id} />
    </section>
  );
}

/** Turnierverlauf und Statistiken eines Spielers. */
export function SpielerKarte({ turnier, teamId: id }: { turnier: Turnier; teamId: string }) {
  const a = spielerAnalyse(turnier, id);
  const name = teamName(turnier, id) ?? "";

  const w = a.wuerfe;
  const f9 = w && first9(w);
  const quote = w && checkoutQuote(w);

  const kacheln: { titel: string; wert: string; info?: string; rang?: Platzierung | null }[] = [
    { titel: "Bilanz", wert: `${a.siege} : ${a.niederlagen}`, info: "Siege : Niederlagen" },
    ...(a.legs.gewonnen + a.legs.verloren > 0
      ? [{ titel: "Legs", wert: `${a.legs.gewonnen} : ${a.legs.verloren}`, info: differenz(a.legs) }]
      : []),
    ...(a.saetze.gewonnen + a.saetze.verloren > 0
      ? [{ titel: "Sätze", wert: `${a.saetze.gewonnen} : ${a.saetze.verloren}`, info: differenz(a.saetze) }]
      : []),
    {
      titel: "Average",
      wert: a.average ? zahl(a.average.schnitt, 2) : "–",
      info: a.average
        ? `bestes ${zahl(a.average.bester)}, schwächstes ${zahl(a.average.schlechtester)}`
        : "noch nicht eingetragen",
      rang: a.rang.average,
    },
    { titel: "180er", wert: String(a.hundertachtzig), rang: a.rang.hundertachtzig },
    {
      titel: "Höchstes Finish",
      wert: a.finishes[0] != null ? String(a.finishes[0]) : "–",
      info: a.finishes.length
        ? `${a.finishes.length} Finishes notiert, ${a.highFinishes} ab ${HIGH_FINISH_AB}`
        : undefined,
      rang: a.rang.highFinish,
    },
    ...(w
      ? [
          { titel: "First 9 Average", wert: f9 === null ? "–" : zahl(f9, 2), info: "erste neun Darts pro Leg" },
          {
            titel: "Checkout-Quote",
            wert: quote === null ? "–" : `${quote} %`,
            info: `${w.checkouts} von ${w.checkoutDarts} Darts auf ein Finish`,
          },
          {
            titel: "Kürzestes Leg",
            wert: w.bestesLeg === null ? "–" : `${w.bestesLeg} Darts`,
            info: w.bestesLeg === null ? "noch kein Leg gewonnen" : undefined,
          },
          { titel: "Höchste Aufnahme", wert: String(w.hoechsteAufnahme) },
        ]
      : []),
  ];
  const wuerfe: [string, number][] = w
    ? [
        ["60 bis 99", w.ab60],
        ["100 bis 139", w.ab100],
        ["140 bis 179", w.ab140],
        ["180", a.hundertachtzig],
        ["Triple", w.triple],
        ["Triple 20", w.triple20],
        ["Bull", w.bull],
        ["Daneben", w.daneben],
        ["Darts gesamt", w.darts],
      ]
    : [];

  return (
    <div className="space-y-4">
      <div>
        <div className="text-2xl font-bold">{name}</div>
        <div className="text-slate-600">
          {a.abschneiden}
          {a.gruppe && ` · ${a.gruppe.titel}: Platz ${a.gruppe.platz} von ${a.gruppe.von}`}
          {a.freilose.map((r) => ` · Freilos in Runde ${r}`)}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {kacheln.map((k) => (
          <div key={k.titel} className="rounded-lg bg-slate-50 p-3">
            <div className="text-xs uppercase tracking-wide text-slate-500">{k.titel}</div>
            <div className="text-2xl font-bold tabular-nums">{k.wert}</div>
            {k.info && <div className="text-xs text-slate-500">{k.info}</div>}
            {k.rang && (
              <div className={`mt-1 text-xs font-semibold ${k.rang.platz === 1 ? "text-amber-600" : "text-emerald-700"}`}>
                {k.rang.platz === 1 ? "🏅 " : ""}Platz {k.rang.platz} von {k.rang.von} im Turnier
              </div>
            )}
          </div>
        ))}
      </div>

      {wuerfe.length > 0 && (
        <div>
          <div className="mb-1 text-sm font-medium">Würfe am Scoreboard</div>
          <dl className="grid grid-cols-2 gap-x-6 text-sm sm:grid-cols-4">
            {wuerfe.map(([titel, n]) => (
              <div key={titel} className="flex justify-between gap-2 border-b border-slate-100 py-1.5">
                <dt className="text-slate-500">{titel}</dt>
                <dd className="font-semibold tabular-nums">{n}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {a.finishes.length > 0 && (
        <div>
          <div className="mb-1 text-sm font-medium">Alle Finishes</div>
          <div className="flex flex-wrap gap-1.5">
            {a.finishes.map((f, i) => (
              <span
                key={i}
                className={`rounded-full px-2.5 py-0.5 text-sm tabular-nums ${
                  f >= HIGH_FINISH_AB ? "bg-emerald-100 font-semibold text-emerald-800" : "bg-slate-100 text-slate-700"
                }`}
              >
                {f}
              </span>
            ))}
          </div>
        </div>
      )}

      {a.spiele.length > 0 ? (
        <div>
          <div className="mb-1 text-sm font-medium">Turnierverlauf</div>
          {/* Handy: jedes Spiel als Zeile mit Statistik darunter */}
          <ul className="divide-y divide-slate-100 text-sm sm:hidden">
            {a.spiele.map((s) => {
              const teile = [
                s.stats?.average != null && `Ø ${zahl(s.stats.average)}`,
                s.stats?.hundertachtzig ? `${s.stats.hundertachtzig}× 180` : null,
                finishesVon(s.stats).length > 0 && `Finish ${finishesVon(s.stats).join(", ")}`,
                checkoutText(s.stats) && `Checkout ${checkoutText(s.stats)}`,
              ].filter(Boolean);
              return (
                <li key={s.spiel.id} className="py-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate">
                      <span className="text-slate-500">{s.runde} · </span>
                      {teamName(turnier, s.gegnerId)}
                    </span>
                    <span
                      className={`shrink-0 font-semibold tabular-nums ${s.gewonnen ? "text-emerald-700" : "text-red-600"}`}
                    >
                      {s.eigene}:{s.gegner} {s.einheit === "saetze" ? "Sätze" : "Legs"}
                    </span>
                  </div>
                  {teile.length > 0 && (
                    <div className="text-xs tabular-nums text-slate-500">{teile.join(" · ")}</div>
                  )}
                </li>
              );
            })}
          </ul>
          <table className="hidden w-full whitespace-nowrap text-sm tabular-nums [&_td]:px-2 [&_th]:px-2 [&_td:first-child]:pl-0 [&_th:first-child]:pl-0 [&_td:last-child]:pr-0 [&_th:last-child]:pr-0 sm:table">
            <thead className="text-xs text-slate-500">
              <tr className="border-b border-slate-200">
                <th className="py-1.5 text-left">Runde</th>
                <th className="text-left">Gegner</th>
                <th className="text-center">Ergebnis</th>
                <th className="text-right">Avg</th>
                <th className="text-right">180er</th>
                <th className="text-right">Checkout</th>
                <th className="pr-1 text-right">Finishes</th>
              </tr>
            </thead>
            <tbody>
              {a.spiele.map((s) => (
                <tr key={s.spiel.id} className="border-b border-slate-100">
                  <td className="py-1.5 text-slate-500">{s.runde}</td>
                  <td>{teamName(turnier, s.gegnerId)}</td>
                  <td className={`text-center font-semibold ${s.gewonnen ? "text-emerald-700" : "text-red-600"}`}>
                    {s.eigene}:{s.gegner} {s.einheit === "saetze" ? "Sätze" : "Legs"}
                  </td>
                  <td className="text-right">{s.stats?.average != null ? zahl(s.stats.average) : "–"}</td>
                  <td className="text-right">{s.stats?.hundertachtzig ?? "–"}</td>
                  <td className="text-right">{checkoutText(s.stats) ?? "–"}</td>
                  <td className="whitespace-normal pr-1 text-right">{finishesVon(s.stats).join(", ") || "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-slate-500">{name} hat noch kein Spiel mit Ergebnis.</p>
      )}

      {a.kommende.length > 0 && (
        <div>
          <div className="mb-1 text-sm font-medium">Nächste Spiele</div>
          <ul className="space-y-1 text-sm">
            {a.kommende.map((k) => (
              <li key={k.spiel.id} className="flex flex-wrap gap-x-2 rounded-md bg-slate-50 px-3 py-1.5">
                <span className="font-semibold tabular-nums">{uhrzeit(k.spiel.beginn)} Uhr</span>
                <span className="text-slate-500">{turnier.einstellungen.felder[k.spiel.feld]}</span>
                <span className="text-slate-500">· {k.runde}</span>
                <span className={k.gegnerFest ? "" : "italic text-slate-400"}>gegen {k.gegner}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function differenz(x: { gewonnen: number; verloren: number }): string {
  const d = x.gewonnen - x.verloren;
  return `Differenz ${d > 0 ? "+" : ""}${d}`;
}
