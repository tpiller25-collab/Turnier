"use client";

import Link from "next/link";
import { useJetzt, useTurnier } from "@/lib/useTurnier";
import { SPORTARTEN } from "@/lib/turnier/sportarten";
import { anzeigeName, freilosIn, hatErgebnis, spielEnde, spielTitel, teamName } from "@/lib/turnier/auswertung";
import type { Spiel, Turnier } from "@/lib/turnier/types";
import { uhrzeit } from "@/lib/format";
import { TabelleAnsicht } from "./TabelleAnsicht";
import { SchweizerBaum } from "./SchweizerBaum";
import { KoBaum } from "./KoBaum";
import { schweizerStand } from "@/lib/turnier/schweizer";
import { startPunkteText } from "@/lib/turnier/darts";
import { BestenlistenAnsicht } from "./BestenlistenAnsicht";

/** Anzeige für Bildschirm oder Beamer in der Halle und, über den QR-Code, fürs Handy. Aktualisiert sich selbst. */
export function LiveAnsicht({ id }: { id: string }) {
  const { turnier, status } = useTurnier(id);
  const jetzt = useJetzt(15_000);

  if (status === "laedt") return <p className="p-8 text-slate-400">Lädt …</p>;
  if (!turnier) return <p className="p-8 text-slate-400">Turnier nicht gefunden.</p>;

  const offen = turnier.spiele
    .filter((sp) => !hatErgebnis(sp))
    .sort((a, b) => a.beginn.localeCompare(b.beginn) || a.feld - b.feld);
  const laufend = offen.filter(
    (sp) => new Date(sp.beginn).getTime() <= jetzt && jetzt < spielEnde(turnier, sp),
  );
  const rest = offen.filter((sp) => !laufend.includes(sp));
  const naechsterBeginn = rest[0]?.beginn;
  const naechste = rest.filter((sp) => sp.beginn === naechsterBeginn);
  const letzte = turnier.spiele
    .filter(hatErgebnis)
    .sort((a, b) => b.beginn.localeCompare(a.beginn) || a.feld - b.feld)
    .slice(0, 6);
  const koSichtbar = turnier.spiele.some((sp) => sp.phase === "ko");

  const schweizer = schweizerStand(turnier);
  const schweizerFertig = !!schweizer && schweizer.runde === schweizer.runden && schweizer.offen === 0;
  const freilos =
    schweizer && schweizer.offen > 0
      ? teamName(turnier, freilosIn(turnier, turnier.gruppen[0], schweizer.runde))
      : null;

  return (
    <div className="fixed inset-0 z-50 overflow-auto bg-slate-900 p-4 text-slate-100 sm:p-6">
      <header className="mb-6 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-sm text-slate-400">
            {SPORTARTEN[turnier.sportart].emoji} {SPORTARTEN[turnier.sportart].name}
            {startPunkteText(turnier) && ` · ${startPunkteText(turnier)}`}
          </div>
          <h1 className="text-2xl font-bold wrap-anywhere sm:text-3xl">{turnier.name}</h1>
        </div>
        <div className="text-2xl font-bold tabular-nums sm:text-4xl">{uhrzeit(new Date(jetzt).toISOString())}</div>
      </header>

      <Link
        href={`/turnier/${turnier.id}`}
        className="mb-6 block rounded-xl bg-slate-800 px-4 py-3 text-center font-semibold hover:bg-slate-700 md:hidden"
      >
        🗓️ Ganzer Spielplan
      </Link>

      {schweizer && (
        <div className="mb-6 space-y-6">
          {/* Sobald alle Runden gespielt sind, zählt vor allem die K.-o.-Runde */}
          {schweizerFertig && koSichtbar && <KoBaum turnier={turnier} dunkel />}
          <SchweizerBaum turnier={turnier} jetzt={jetzt} />
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_1.2fr]">
        <div className="min-w-0 space-y-6">
          {laufend.length > 0 && (
            <Block titel="Läuft gerade" akzent>
              {laufend.map((sp) => (
                <LiveSpiel key={sp.id} turnier={turnier} spiel={sp} />
              ))}
            </Block>
          )}
          {naechste.length > 0 && (
            <Block titel={`Als Nächstes · ${uhrzeit(naechsterBeginn!)} Uhr`}>
              {naechste.map((sp) => (
                <LiveSpiel key={sp.id} turnier={turnier} spiel={sp} />
              ))}
            </Block>
          )}
          {freilos && (
            <p className="text-slate-300">
              Freilos in Runde {schweizer!.runde}: <span className="font-semibold">{freilos}</span>
            </p>
          )}
          {!schweizer && letzte.length > 0 && (
            <Block titel="Letzte Ergebnisse">
              {letzte.map((sp) => (
                <LiveSpiel key={sp.id} turnier={turnier} spiel={sp} />
              ))}
            </Block>
          )}
        </div>
        <div className="min-w-0 space-y-6">
          {turnier.gruppen.length > 0 && (
            <div className={`grid grid-cols-1 gap-4 ${schweizer ? "" : "lg:grid-cols-2"}`}>
              {turnier.gruppen.map((g) => (
                <TabelleAnsicht key={g.id} turnier={turnier} gruppe={g} dunkel />
              ))}
            </div>
          )}
          {koSichtbar && !schweizerFertig && <KoBaum turnier={turnier} dunkel />}
          {turnier.sportart === "darts" && <BestenlistenAnsicht turnier={turnier} dunkel max={5} />}
        </div>
      </div>
    </div>
  );
}

function Block({ titel, akzent, children }: { titel: string; akzent?: boolean; children: React.ReactNode }) {
  return (
    <section>
      <h2
        className={`mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide ${
          akzent ? "text-amber-400" : "text-slate-400"
        }`}
      >
        {akzent && <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-amber-400" />}
        {titel}
      </h2>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function LiveSpiel({ turnier, spiel }: { turnier: Turnier; spiel: Spiel }) {
  const heim = anzeigeName(turnier, spiel.heim);
  const gast = anzeigeName(turnier, spiel.gast);
  const info = spielTitel(turnier, spiel);
  return (
    <div className="rounded-xl bg-slate-800 px-4 py-3">
      <div className="mb-1 flex justify-between text-xs text-slate-400">
        <span>{turnier.einstellungen.felder[spiel.feld]}</span>
        <span>{info}</span>
      </div>
      <div className="flex items-center gap-2 sm:gap-3 sm:text-lg">
        <span className={`min-w-0 flex-1 wrap-anywhere hyphens-auto sm:truncate text-right ${heim.fest ? "" : "italic text-slate-500"}`}>
          {heim.name}
        </span>
        <span className="w-16 shrink-0 text-center text-2xl sm:w-20 font-bold tabular-nums">
          {hatErgebnis(spiel) ? `${spiel.toreHeim}:${spiel.toreGast}` : "–:–"}
        </span>
        <span className={`min-w-0 flex-1 wrap-anywhere hyphens-auto sm:truncate ${gast.fest ? "" : "italic text-slate-500"}`}>{gast.name}</span>
      </div>
    </div>
  );
}
