"use client";

import { useEffect, useRef, useState } from "react";
import { merkeBoardSpiel } from "@/lib/board";
import { fehlerText } from "@/lib/fehler";
import { hatErgebnis, loeseAuf, spielTitel, teamName } from "@/lib/turnier/auswertung";
import { checkoutWeg, wegText } from "@/lib/turnier/checkout";
import { modusKurz } from "@/lib/turnier/darts";
import {
  average,
  boardErgebnis,
  boardStand,
  dartText,
  liveStand,
  wert,
  type BoardDaten,
  type BoardSpiel,
  type BoardStand,
  type Dart,
  type Seite,
} from "@/lib/turnier/scoreboard";
import { checkoutQuote, first9 } from "@/lib/turnier/statistik";
import type { Spiel, Turnier } from "@/lib/turnier/types";
import { CheckoutTabelle } from "./CheckoutTabelle";

const ZAHLEN = Array.from({ length: 20 }, (_, i) => i + 1);
const FELD_ART = [
  { mal: 1, name: "Einfach" },
  { mal: 2, name: "Double" },
  { mal: 3, name: "Triple" },
] as const;

const alsAverage = (n: number | null) =>
  n === null ? "–" : n.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/**
 * Sendet den Zwischenstand, sobald er sich ändert: immer nur einen auf einmal und danach gleich den
 * neuesten, damit ein langsames Netz keinen alten Stand nachreicht. Liefert die Fehlermeldung, wenn
 * es zweimal hintereinander nicht klappt.
 */
function useZwischenstand(live: string | null, schreiben: (daten: BoardDaten) => Promise<void>) {
  const [offline, setOffline] = useState<string | null>(null);
  const aktuell = useRef({ live, schreiben });
  const wecken = useRef(() => {});

  useEffect(() => {
    let aktiv = true;
    let laeuft = false;
    let gesendet: string | null = null;
    let fehlversuche = 0;
    const warten = (ms: number) => new Promise<void>((fertig) => setTimeout(fertig, ms));
    wecken.current = async () => {
      if (laeuft) return;
      laeuft = true;
      while (aktiv && aktuell.current.live && aktuell.current.live !== gesendet) {
        const stand = aktuell.current.live;
        try {
          await Promise.race([
            aktuell.current.schreiben({ live: JSON.parse(stand) }),
            warten(10_000).then(() => Promise.reject(new Error("Keine Antwort vom Server."))),
          ]);
          gesendet = stand;
          fehlversuche = 0;
          if (aktiv) setOffline(null);
        } catch (e) {
          fehlversuche++;
          if (aktiv && fehlversuche > 1) setOffline(fehlerText(e));
          await warten(fehlversuche > 1 ? 10_000 : 2_000);
        }
      }
      laeuft = false;
    };
    return () => {
      aktiv = false;
    };
  }, []);

  useEffect(() => {
    aktuell.current = { live, schreiben };
    wecken.current();
  });

  return offline;
}

/** Zählt ein Spiel Dart für Dart. Jeder Dart wird auf dem Gerät gesichert, Zwischenstände pro Aufnahme gesendet. */
export function Zaehler({
  turnier,
  spiel,
  anfang,
  geraet,
  schreiben,
  zurueck,
}: {
  turnier: Turnier;
  spiel: Spiel;
  anfang: BoardSpiel;
  geraet: string;
  schreiben: (daten: BoardDaten) => Promise<void>;
  zurueck: () => void;
}) {
  const [partie, setPartie] = useState(anfang);
  const [mal, setMal] = useState<Dart["mal"]>(1);
  const [tabelle, setTabelle] = useState(false);
  const stand = boardStand(partie);
  const name: Record<Seite, string> = {
    heim: teamName(turnier, partie.heimId) ?? "?",
    gast: teamName(turnier, partie.gastId) ?? "?",
  };

  useEffect(() => merkeBoardSpiel(turnier.id, spiel.id, partie), [turnier.id, spiel.id, partie]);

  const live = stand.sieger ? null : JSON.stringify(liveStand(partie, geraet));
  const offline = useZwischenstand(live, schreiben);

  const werfen = (d: Dart) => {
    setPartie((p) => ({ ...p, darts: [...p.darts, d] }));
    setMal(1);
  };
  const rueckgaengig = () => {
    setPartie((p) => ({ ...p, darts: p.darts.slice(0, -1) }));
    setMal(1);
  };

  const anderePaarung =
    loeseAuf(turnier, spiel.heim) !== partie.heimId || loeseAuf(turnier, spiel.gast) !== partie.gastId;
  if (anderePaarung || (hatErgebnis(spiel) && !stand.sieger))
    return (
      <Hinweis
        titel={anderePaarung ? "Die Paarung wurde geändert" : "Das Ergebnis steht schon fest"}
        text={
          anderePaarung
            ? "Dieses Spiel wurde neu ausgelost."
            : `Im Turnier ist ${spiel.toreHeim}:${spiel.toreGast} eingetragen.`
        }
        zurueck={() => {
          merkeBoardSpiel(turnier.id, spiel.id, null);
          zurueck();
        }}
      />
    );

  if (stand.sieger)
    return (
      <Spielende
        partie={partie}
        stand={stand}
        name={name}
        schreiben={schreiben}
        fertig={() => {
          merkeBoardSpiel(turnier.id, spiel.id, null);
          zurueck();
        }}
        zurueck={zurueck}
        rueckgaengig={rueckgaengig}
      />
    );

  const aufSaetze = partie.modus.einheit === "saetze";
  const geworfen = stand.aufnahme.reduce((n, d) => n + wert(d), 0);
  const rest = stand.rest[stand.amZug];
  const weg = checkoutWeg(rest, 3 - stand.aufnahme.length, partie);
  const e = stand.ereignis;
  const meldung =
    e?.typ === "ueberworfen"
      ? `${name[e.seite]} hat überworfen`
      : e
        ? `${e.typ === "satz" ? "Satz" : "Leg"} für ${name[e.seite]} mit ${e.finish} Finish`
        : null;

  const spieler = (seite: Seite) => {
    const dran = stand.amZug === seite;
    const letzte = stand.letzte[seite];
    return (
      <div
        aria-current={dran || undefined}
        className={`@container flex min-w-0 flex-1 flex-col justify-between rounded-3xl p-3 transition-colors duration-300 sm:p-5 ${
          dran ? "bg-white text-black" : "bg-[#1c1c1e] text-[#98989d]"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <span className="min-w-0 truncate text-lg font-semibold sm:text-2xl">
            {name[seite]}
            {stand.beginntLeg === seite && (
              <span className="ml-1.5 inline-block h-2 w-2 rounded-full bg-[#ff453a] align-middle" title="hat das Leg begonnen" />
            )}
          </span>
          <span className="shrink-0 text-lg font-semibold tabular-nums sm:text-2xl" title={aufSaetze ? "Sätze und Legs" : "Legs"}>
            {aufSaetze && `${stand.saetze[seite]} | `}
            {stand.legs[seite]}
          </span>
        </div>
        <div
          data-rest={seite}
          className="text-[clamp(3.25rem,44cqw,12rem)] font-semibold leading-none tracking-tighter tabular-nums"
        >
          {stand.rest[seite]}
        </div>
        <div className="flex justify-between gap-2 whitespace-nowrap text-sm tabular-nums sm:text-lg [@media(max-height:450px)]:text-xs">
          <span>Ø {alsAverage(average(stand.werte[seite]))}</span>
          <span>{letzte && (letzte.ueberworfen ? "überworfen" : `zuletzt ${letzte.punkte}`)}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col gap-2 p-2 sm:gap-3 sm:p-4 landscape:flex-row">
      <section className="flex flex-col gap-2 sm:gap-3 landscape:min-w-0 landscape:flex-1">
        <header className="flex items-center justify-between gap-3 px-2 text-sm text-[#98989d] sm:text-base">
          <button onClick={zurueck} className="-mx-2 px-2 py-1 text-base text-[#409cff] sm:text-lg">
            Pause
          </button>
          <span className="min-w-0 truncate">
            {spielTitel(turnier, spiel)} · {modusKurz(partie.modus)}
          </span>
          <button onClick={() => setTabelle(true)} className="-mx-2 px-2 py-1 text-base text-[#409cff] sm:text-lg">
            Checkouts
          </button>
        </header>
        {offline && (
          <p className="rounded-2xl bg-[#3a2a00] px-4 py-2 text-sm text-[#ffd60a]">
            Zwischenstand nicht gesendet, die Würfe sind auf diesem Gerät gesichert. {offline}
          </p>
        )}
        <div className="flex gap-2 sm:gap-3 landscape:min-h-0 landscape:flex-1">
          {spieler("heim")}
          {spieler("gast")}
        </div>
        <div className="flex items-stretch gap-2 sm:gap-3" aria-live="polite">
          {meldung ? (
            <div
              className={`flex h-14 min-w-0 flex-1 [@media(max-height:450px)]:h-11 flex-col items-center justify-center overflow-hidden rounded-2xl px-3 font-semibold ${
                weg ? "text-sm leading-tight sm:text-lg" : "text-lg sm:text-2xl"
              } sm:h-20 ${
                e!.typ === "ueberworfen" ? "bg-[#3b1210] text-[#ff9f97]" : "bg-[#12381f] text-[#30d158]"
              }`}
            >
              <span className="max-w-full truncate">{meldung}</span>
              {weg && (
                <span className="text-base leading-tight text-white sm:text-xl">
                  {name[stand.amZug]}: {wegText(weg)}
                </span>
              )}
            </div>
          ) : (
            <>
              {[0, 1, 2].map((i) => {
                const tipp = weg?.[i - stand.aufnahme.length];
                return (
                  <div
                    key={i}
                    data-tipp={tipp ? dartText(tipp) : undefined}
                    className={`grid h-14 flex-1 [@media(max-height:450px)]:h-11 [@media(max-height:450px)]:text-xl place-items-center rounded-2xl text-2xl font-semibold tabular-nums sm:h-20 sm:text-4xl ${
                      stand.aufnahme[i]
                        ? "bg-[#2c2c2e]"
                        : tipp
                          ? "border-2 border-dashed border-[#1f8a3b] text-[#30d158]"
                          : "bg-[#1c1c1e] text-[#48484a]"
                    }`}
                  >
                    {stand.aufnahme[i] ? dartText(stand.aufnahme[i]) : tipp ? dartText(tipp) : "·"}
                  </div>
                );
              })}
              <div className="grid h-14 flex-1 [@media(max-height:450px)]:h-11 [@media(max-height:450px)]:text-xl place-items-center text-3xl font-semibold tabular-nums sm:h-20 sm:text-5xl">
                {geworfen}
              </div>
            </>
          )}
        </div>
      </section>

      <section className="flex min-h-0 flex-1 flex-col gap-2 sm:gap-3" aria-label="Dart eintippen">
        <div className="flex rounded-2xl bg-[#1c1c1e] p-1" role="group" aria-label="Feld">
          {FELD_ART.map((f) => (
            <button
              key={f.mal}
              aria-pressed={mal === f.mal}
              onClick={() => setMal(f.mal)}
              className={`flex-1 rounded-xl py-3 text-lg font-semibold sm:py-4 sm:text-xl [@media(max-height:450px)]:py-1.5 [@media(max-height:450px)]:text-base ${
                mal === f.mal ? ["bg-[#636366]", "bg-[#1f8a3b]", "bg-[#d70015]"][f.mal - 1] : "text-[#98989d]"
              }`}
            >
              {f.name}
            </button>
          ))}
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-5 grid-rows-5 gap-1.5 sm:gap-2">
          {ZAHLEN.map((n) => (
            <Taste key={n} mal={mal} feld={n} werfen={werfen} />
          ))}
          <Taste mal={mal === 2 ? 2 : 1} feld={25} gesperrt={mal === 3} werfen={werfen} />
          <button
            onClick={() => werfen({ feld: 0, mal: 1 })}
            className="col-span-2 rounded-2xl bg-[#2c2c2e] text-lg font-semibold active:bg-[#636366] sm:text-2xl [@media(max-height:450px)]:text-base"
          >
            Daneben
          </button>
          <button
            onClick={rueckgaengig}
            disabled={!partie.darts.length}
            className="col-span-2 rounded-2xl bg-[#2c2c2e] text-lg font-semibold text-[#ff9f0a] active:bg-[#636366] disabled:opacity-40 sm:text-2xl [@media(max-height:450px)]:text-base"
          >
            Rückgängig
          </button>
        </div>
      </section>
      {tabelle && <CheckoutTabelle regeln={partie} rest={rest} schliessen={() => setTabelle(false)} />}
    </div>
  );
}

/** Zeigt, was der Dart zählt: bei Triple steht auf der 20 also 60. */
function Taste({
  feld,
  mal,
  gesperrt = false,
  werfen,
}: {
  feld: number;
  mal: Dart["mal"];
  gesperrt?: boolean;
  werfen: (d: Dart) => void;
}) {
  const d = { feld, mal };
  return (
    <button
      disabled={gesperrt}
      aria-label={dartText(d)}
      onClick={() => werfen(d)}
      className={`flex flex-col items-center justify-center rounded-2xl font-semibold tabular-nums disabled:opacity-30 ${
        ["bg-[#2c2c2e] active:bg-[#636366]", "bg-[#12381f] active:bg-[#1f8a3b]", "bg-[#3b1210] active:bg-[#d70015]"][mal - 1]
      }`}
    >
      <span className="text-2xl leading-none sm:text-4xl [@media(max-height:450px)]:text-xl">{wert(d)}</span>
      {(mal > 1 || feld === 25) && (
        <span className="mt-0.5 text-xs font-medium leading-none opacity-70 sm:mt-1 sm:text-sm [@media(max-height:450px)]:mt-0 [@media(max-height:450px)]:text-[10px]">
          {feld === 25 && mal === 1 ? "Bull" : dartText(d)}
        </span>
      )}
    </button>
  );
}

function Spielende({
  partie,
  stand,
  name,
  schreiben,
  fertig,
  zurueck,
  rueckgaengig,
}: {
  partie: BoardSpiel;
  stand: BoardStand;
  name: Record<Seite, string>;
  schreiben: (daten: BoardDaten) => Promise<void>;
  fertig: () => void;
  zurueck: () => void;
  rueckgaengig: () => void;
}) {
  const [status, setStatus] = useState<"bereit" | "sendet" | "fehler">("bereit");
  const [fehler, setFehler] = useState("");
  const ergebnis = boardErgebnis(partie);

  const speichern = async () => {
    setStatus("sendet");
    try {
      await schreiben(ergebnis);
      fertig();
    } catch (e) {
      setFehler(fehlerText(e));
      setStatus("fehler");
    }
  };

  const zeile = (titel: string, w: (s: Seite) => string | number) => (
    <tr className="border-t border-[#38383a]">
      <td className="w-1/3 py-2 text-xl sm:text-2xl font-semibold tabular-nums">{w("heim")}</td>
      <th className="py-2 text-sm sm:text-base font-normal text-[#98989d]">{titel}</th>
      <td className="w-1/3 py-2 text-xl sm:text-2xl font-semibold tabular-nums">{w("gast")}</td>
    </tr>
  );

  return (
    <div className="flex h-full flex-col text-center">
      <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex min-h-full max-w-xl flex-col justify-center gap-4 p-6 pb-2">
        <div>
          <p className="text-xl text-[#98989d]">Sieg für</p>
          <h1 className="text-4xl font-semibold tracking-tight wrap-anywhere sm:text-6xl">{name[stand.sieger!]}</h1>
        </div>
        <table className="w-full table-fixed">
          <thead>
            <tr className="text-lg">
              <th className="truncate pb-3 font-semibold">{name.heim}</th>
              <td className="pb-3 text-4xl font-semibold tabular-nums">
                {ergebnis.toreHeim}:{ergebnis.toreGast}
              </td>
              <th className="truncate pb-3 font-semibold">{name.gast}</th>
            </tr>
          </thead>
          <tbody>
            {zeile("Average", (s) => alsAverage(average(stand.werte[s])))}
            {zeile("First 9", (s) => alsAverage(first9(stand.werte[s])))}
            {zeile("Checkout", (s) => {
              const w = stand.werte[s];
              return w.checkoutDarts ? `${checkoutQuote(w)} %` : "–";
            })}
            {zeile("Höchste Aufnahme", (s) => stand.werte[s].hoechsteAufnahme)}
            {zeile("60+", (s) => stand.werte[s].ab60)}
            {zeile("100+", (s) => stand.werte[s].ab100)}
            {zeile("140+", (s) => stand.werte[s].ab140)}
            {zeile("180er", (s) => stand.werte[s].hundertachtzig)}
            {zeile("Höchstes Finish", (s) => Math.max(0, ...stand.werte[s].finishes) || "–")}
            {zeile("Kürzestes Leg", (s) => (stand.werte[s].bestesLeg ? `${stand.werte[s].bestesLeg} Darts` : "–"))}
          </tbody>
        </table>
      </div>
      </div>
      {/* Bleibt immer sichtbar, damit niemand das Speichern übersieht */}
      <div className="mx-auto w-full max-w-xl space-y-3 px-6 pb-4 pt-2">
        {status === "fehler" && (
          <p className="rounded-2xl bg-[#3a2a00] p-4 text-[#ffd60a]">
            Noch nicht gespeichert. Das Spiel ist auf diesem Gerät gesichert. {fehler}
          </p>
        )}
        <div className="space-y-2">
          <button
            onClick={speichern}
            disabled={status === "sendet"}
            className="w-full rounded-2xl bg-[#0a84ff] py-4 text-xl font-semibold active:bg-[#0060c0] disabled:opacity-60"
          >
            {status === "sendet" ? "Speichert …" : status === "fehler" ? "Noch einmal versuchen" : "Ergebnis speichern"}
          </button>
          <div className="flex justify-between">
            <button onClick={rueckgaengig} disabled={status === "sendet"} className="p-3 text-lg text-[#ff9f0a]">
              Letzten Dart zurück
            </button>
            <button onClick={zurueck} disabled={status === "sendet"} className="p-3 text-lg text-[#409cff]">
              Später speichern
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Hinweis({ titel, text, zurueck }: { titel: string; text: string; zurueck: () => void }) {
  return (
    <div className="grid h-full place-items-center p-6 text-center">
      <div className="space-y-4">
        <h1 className="text-4xl font-semibold tracking-tight">{titel}</h1>
        <p className="text-xl text-[#98989d]">{text}</p>
        <button onClick={zurueck} className="rounded-full bg-[#0a84ff] px-8 py-3 text-xl font-semibold">
          Zur Übersicht
        </button>
      </div>
    </div>
  );
}
