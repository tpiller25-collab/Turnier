"use client";

import { Barlow_Condensed } from "next/font/google";
import Link from "next/link";
import { useJetzt, useTurnier } from "@/lib/useTurnier";
import { SPORTARTEN } from "@/lib/turnier/sportarten";
import { fortschritt, hatErgebnis, spielTitel, turnierSieger } from "@/lib/turnier/auswertung";
import type { Turnier } from "@/lib/turnier/types";
import { uhrzeit } from "@/lib/format";
import { startPunkteText } from "@/lib/turnier/darts";
import { schweizerStand } from "@/lib/turnier/schweizer";
import { AuslosungsShow } from "../show/AuslosungsShow";
import { BestenlistenAnsicht } from "../BestenlistenAnsicht";
import { EndstandAnsicht } from "../EndstandAnsicht";
import { TurnierZahlenAnsicht } from "../TurnierZahlenAnsicht";
import { TabelleAnsicht } from "../TabelleAnsicht";
import { Paarung } from "./Baum";
import { BoardKarten } from "./BoardKarten";
import { LiveKoBaum } from "./LiveKoBaum";
import { SchweizerBaum } from "./SchweizerBaum";

const barlow = Barlow_Condensed({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700"],
  variable: "--font-barlow-condensed",
});

/** Anzeige für Bildschirm oder Beamer in der Halle und, über den QR-Code, fürs Handy. Aktualisiert sich selbst. */
export function LiveAnsicht({ id }: { id: string }) {
  const { turnier, status } = useTurnier(id);
  const jetzt = useJetzt(15_000);

  return (
    <div
      className={`${barlow.variable} fixed inset-0 z-50 overflow-auto bg-halle font-anzeige font-medium text-sisal`}
    >
      {turnier ? (
        <>
          <Inhalt turnier={turnier} jetzt={jetzt} />
          <AuslosungsShow turnier={turnier} />
        </>
      ) : (
        <p className="p-8 text-xl text-sisal-matt">{status === "laedt" ? "Lädt …" : "Turnier nicht gefunden."}</p>
      )}
    </div>
  );
}

function Inhalt({ turnier, jetzt }: { turnier: Turnier; jetzt: number }) {
  const schweizer = schweizerStand(turnier);
  const schweizerFertig = !!schweizer && schweizer.runde === schweizer.runden && schweizer.offen === 0;
  const hatKo = turnier.spiele.some((sp) => sp.phase === "ko");
  const letzte = turnier.spiele
    .filter(hatErgebnis)
    .sort((a, b) => b.beginn.localeCompare(a.beginn) || a.feld - b.feld)
    .slice(0, 6);
  const koVorne = hatKo && (turnier.gruppen.length === 0 || schweizerFertig);

  const tabellen = turnier.gruppen.map((g) => <TabelleAnsicht key={g.id} turnier={turnier} gruppe={g} dunkel />);

  return (
    <div className="relative min-h-full overflow-hidden">
      {turnier.sportart === "darts" && (
        <div aria-hidden className="scheibe pointer-events-none hidden sm:block absolute -right-72 -top-96 h-[64rem] w-[64rem] rounded-full" />
      )}
      <div className="relative space-y-5 p-4 sm:p-6">
        <Kopf turnier={turnier} jetzt={jetzt} />

        <Link
          href={`/turnier/${turnier.id}`}
          className="block rounded-lg bg-tafel px-4 py-3 text-center text-lg font-semibold ring-1 ring-tafel-hell md:hidden"
        >
          Ganzer Spielplan
        </Link>

        <BoardKarten turnier={turnier} jetzt={jetzt} />

        <EndstandAnsicht turnier={turnier} dunkel />
        {turnierSieger(turnier) && <TurnierZahlenAnsicht turnier={turnier} dunkel />}

        {schweizer ? (
          <>
            <div className="grid grid-cols-1 gap-6 2xl:grid-cols-[minmax(0,1fr)_21rem]">
              <div className="min-w-0">
                {koVorne ? (
                  <LiveKoBaum turnier={turnier} jetzt={jetzt} gross />
                ) : (
                  <SchweizerBaum turnier={turnier} jetzt={jetzt} />
                )}
              </div>
              <div className="min-w-0">{tabellen}</div>
            </div>
            {koVorne && <SchweizerBaum turnier={turnier} jetzt={jetzt} />}
            {hatKo && !koVorne && <LiveKoBaum turnier={turnier} jetzt={jetzt} />}
          </>
        ) : (
          <>
            {koVorne && <LiveKoBaum turnier={turnier} jetzt={jetzt} gross />}
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_1.6fr]">
              {letzte.length > 0 && (
                <section className="min-w-0">
                  <h2 className="mb-2 text-xl font-bold">Letzte Ergebnisse</h2>
                  <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
                    {letzte.map((sp) => (
                      <div key={sp.id} className="rounded-lg bg-tafel ring-1 ring-tafel-hell">
                        <div className="px-3 pt-1.5 text-base text-sisal-matt">{spielTitel(turnier, sp)}</div>
                        <Paarung turnier={turnier} spiel={sp} jetzt={jetzt} />
                      </div>
                    ))}
                  </div>
                </section>
              )}
              {tabellen.length > 0 && (
                <div className="grid min-w-0 grid-cols-1 content-start gap-4 lg:grid-cols-2">{tabellen}</div>
              )}
            </div>
            {hatKo && !koVorne && <LiveKoBaum turnier={turnier} jetzt={jetzt} />}
          </>
        )}

        {turnier.sportart === "darts" && <BestenlistenAnsicht turnier={turnier} dunkel max={5} />}
      </div>
    </div>
  );
}

function Kopf({ turnier, jetzt }: { turnier: Turnier; jetzt: number }) {
  const schweizer = schweizerStand(turnier);
  const f = fortschritt(turnier);
  const phase = turnierSieger(turnier)
    ? "Turnier beendet"
    : schweizer?.runde === 0
      ? "Auslosung folgt"
      : schweizer && (schweizer.offen > 0 || schweizer.auslosbar)
      ? `Runde ${schweizer.runde} von ${schweizer.runden}`
      : null;
  const zeile = [
    [SPORTARTEN[turnier.sportart].name, startPunkteText(turnier)].filter(Boolean).join(" "),
    phase,
    `${f.gespielt} von ${f.gesamt} Spielen gespielt`,
  ].filter(Boolean);
  return (
    <header className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-4xl font-bold leading-none wrap-anywhere sm:text-6xl">{turnier.name}</h1>
        <p className="mt-1.5 text-lg leading-tight text-sisal-matt sm:text-xl">{zeile.join(", ")}</p>
      </div>
      <div className="text-4xl font-bold leading-none tabular-nums sm:text-6xl">
        {uhrzeit(new Date(jetzt).toISOString())}
      </div>
    </header>
  );
}
