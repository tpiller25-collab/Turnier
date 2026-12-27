"use client";

import { freilosIn, hatErgebnis, teamName } from "@/lib/turnier/auswertung";
import { starteShow } from "@/lib/turnier/auslosungsshow";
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
  // Bis zum ersten Ergebnis der Runde lässt sich die Show wiederholen
  const rundeOffen =
    runde > 0 && !veraltet && turnier.spiele.every((sp) => sp.phase === "ko" || sp.runde !== runde || !hatErgebnis(sp));
  const freilose = Array.from({ length: runde }, (_, i) => ({
    runde: i + 1,
    name: teamName(turnier, freilosIn(turnier, turnier.gruppen[0], i + 1)),
  })).filter((f) => f.name);

  return (
    <section className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-semibold">
            Schweizer System · {runde ? `Runde ${runde} von ${runden}` : `${runden} Runden`}
          </div>
          <div>
            {offen > 0
              ? `Noch ${offen} ${offen === 1 ? "Spiel" : "Spiele"} offen${runde < runden ? `, dann wird Runde ${runde + 1} ausgelost` : ""}.`
              : auslosbar
                ? runde === 0
                  ? "Sind alle da? Die Auslosung läuft auf allen Geräten, auf denen das Turnier oder die Live-Ansicht offen ist."
                  : `Alle Ergebnisse da. Runde ${auslosbar} kann ausgelost werden.`
                : "Alle Runden sind gespielt."}
          </div>
        </div>
        {bearbeitbar && auslosbar && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button className="underline" onClick={() => aendern((t) => loseRundeAus(t, auslosbar))}>
              Ohne Show
            </button>
            <button className={knopf} onClick={() => aendern((t) => starteShow(loseRundeAus(t, auslosbar), auslosbar))}>
              Runde {auslosbar} auslosen
            </button>
          </div>
        )}
        {bearbeitbar && rundeOffen && (
          <button className="underline" onClick={() => aendern((t) => starteShow(t, runde))}>
            Auslosung noch einmal zeigen
          </button>
        )}
      </div>
      {bearbeitbar && veraltet && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-amber-100 p-3 text-amber-950">
          <span>Ein früheres Ergebnis wurde geändert. Die Paarungen passen nicht mehr zur Tabelle.</span>
          <button
            className="rounded-lg border border-amber-500 bg-white px-3 py-2 font-semibold hover:bg-amber-50"
            onClick={() => aendern((t) => starteShow(loseRundeAus(t, veraltet), veraltet))}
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
