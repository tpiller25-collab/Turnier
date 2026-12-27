"use client";

import { freilosIn, teamName } from "@/lib/turnier/auswertung";
import { loseRundeAus, schweizerStand } from "@/lib/turnier/schweizer";
import { fuelleRundeZufaellig } from "@/lib/turnier/testhilfe";
import type { Turnier } from "@/lib/turnier/types";

const knopf = "rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700";

/** Stand der Schweizer Runden, Freilose und Knopf zum Auslosen der nächsten Runde. */
export function SchweizerSteuerung({
  turnier,
  bearbeitbar,
  aendern,
}: {
  turnier: Turnier;
  bearbeitbar: boolean;
  aendern: (fn: (t: Turnier) => Turnier) => Promise<void>;
}) {
  const stand = schweizerStand(turnier);
  if (!stand) return null;
  const { runde, runden, offen, auslosbar, veraltet } = stand;
  const freilose = Array.from({ length: runde }, (_, i) => ({
    runde: i + 1,
    name: teamName(turnier, freilosIn(turnier, turnier.gruppen[0], i + 1)),
  })).filter((f) => f.name);

  return (
    <section className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-semibold">
            Schweizer System · Runde {runde} von {runden}
          </div>
          <div>
            {offen > 0
              ? `Noch ${offen} ${offen === 1 ? "Spiel" : "Spiele"} offen${runde < runden ? `, dann wird Runde ${runde + 1} ausgelost` : ""}.`
              : auslosbar
                ? `Alle Ergebnisse da. Runde ${auslosbar} kann ausgelost werden.`
                : "Alle Runden sind gespielt."}
          </div>
        </div>
        {bearbeitbar && auslosbar && (
          <button className={knopf} onClick={() => aendern((t) => loseRundeAus(t, auslosbar))}>
            Runde {auslosbar} auslosen
          </button>
        )}
      </div>
      {bearbeitbar && veraltet && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-amber-100 p-3 text-amber-950">
          <span>Ein früheres Ergebnis wurde geändert. Die Paarungen passen nicht mehr zur Tabelle.</span>
          <button
            className="rounded-lg border border-amber-500 bg-white px-3 py-2 font-semibold hover:bg-amber-50"
            onClick={() => aendern((t) => loseRundeAus(t, veraltet))}
          >
            Runde {veraltet} neu auslosen
          </button>
        </div>
      )}
      {freilose.length > 0 && (
        <p>
          <span className="font-semibold">Freilos (zählt als Sieg):</span>{" "}
          {freilose.map((f) => `Runde ${f.runde} ${f.name}`).join(" · ")}
        </p>
      )}
      {bearbeitbar && process.env.NEXT_PUBLIC_TESTHILFE === "1" && (
        <button className="text-emerald-800 underline" onClick={() => aendern(fuelleRundeZufaellig)}>
          Testhilfe: aktuelle Runde mit Zufallsergebnissen füllen
        </button>
      )}
    </section>
  );
}
