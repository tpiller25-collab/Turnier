"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { speicher } from "@/lib/speicher";
import { fehlerText } from "@/lib/fehler";
import { SPORTARTEN, SPORTART_LISTE } from "@/lib/turnier/sportarten";
import { dartsRunden, einheitlicheStartPunkte, modusFuer, setzeStartPunkteFuerAlle } from "@/lib/turnier/darts";
import { DartsModusEditor } from "./DartsModusEditor";
import { StartPunkteWahl } from "./StartPunkteWahl";
import {
  erstelleTurnier,
  pruefeEingabe,
  standardEinstellungen,
  type TurnierEingabe,
} from "@/lib/turnier/generator";
import { maxSchweizerRunden } from "@/lib/turnier/schweizer";
import type { Einstellungen, Format, Sportart } from "@/lib/turnier/types";
import { alsLokalesDatum, uhrzeit } from "@/lib/format";
import { spielEnde } from "@/lib/turnier/auswertung";

const BEISPIEL_TEAMS = [
  "FC Sonnenberg",
  "SV Talblick",
  "TSV Eichenhain",
  "SG Lindenau",
  "VfB Mühlbach",
  "Rot-Weiß Kirchdorf",
  "SC Seeheim",
  "TuS Waldkirch",
];

const BEISPIEL_SPIELER = [
  "Anna Pfeil",
  "Ben Bullseye",
  "Carla Doppel",
  "Dennis Triple",
  "Eva Checkout",
  "Felix Wurf",
  "Greta Leg",
  "Hannes Board",
  "Ida Segment",
  "Jonas Tops",
  "Klara Bounce",
  "Lukas Oche",
  "Mia Checkdart",
];

const FORMATE: { wert: Format; name: string; text: string }[] = [
  { wert: "gruppen_ko", name: "Gruppen + K.-o.", text: "Gruppenphase, danach Finalrunde" },
  { wert: "schweizer", name: "Schweizer System", text: "Jede Runde gegen etwa gleich Starke, danach K.-o." },
  { wert: "gruppen", name: "Nur Gruppen", text: "Jeder gegen jeden, z. B. als Liga" },
  { wert: "ko", name: "Nur K.-o.", text: "Wer verliert, ist raus" },
];

const feldKlasse =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200";

export default function NeuesTurnierFormular() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [sportart, setSportart] = useState<Sportart>("fussball");
  const [teamText, setTeamText] = useState("");
  const [auslosen, setAuslosen] = useState(false);
  const [e, setE] = useState<Einstellungen>(() => standardEinstellungen("fussball"));
  const [gesendet, setGesendet] = useState(false);
  const [speichert, setSpeichert] = useState(false);
  const [speicherFehler, setSpeicherFehler] = useState<string | null>(null);

  const setze = <K extends keyof Einstellungen>(k: K, v: Einstellungen[K]) =>
    setE((alt) => ({ ...alt, [k]: v }));

  const regeln = SPORTARTEN[sportart];
  const wer = regeln.teilnehmer;
  const ort = regeln.ort;

  const waehleSportart = (s: Sportart) => {
    setSportart(s);
    const r = SPORTARTEN[s];
    const altOrt = SPORTARTEN[sportart].ort.einzahl;
    setE((alt) => ({
      ...alt,
      // Standardnamen wie "Feld 2" zu "Board 2" umbenennen, eigene Namen behalten
      felder: alt.felder.map((f, i) => (f === `${altOrt} ${i + 1}` ? `${r.ort.einzahl} ${i + 1}` : f)),
      dartsModus: r.legsZumSieg !== undefined ? (alt.dartsModus ?? {}) : undefined,
      startPunkte: r.legsZumSieg !== undefined ? (alt.startPunkte ?? 501) : undefined,
      spielMinuten: r.spielMinuten,
      pauseMinuten: r.pauseMinuten,
      punkteSieg: r.punkteSieg,
      punkteUnentschieden: r.punkteUnentschieden,
      punkteNiederlage: r.punkteNiederlage,
    }));
  };

  const setzeFeldAnzahl = (n: number) => {
    const anzahl = Math.max(1, Math.min(20, n || 1));
    setE((alt) => ({
      ...alt,
      felder: Array.from({ length: anzahl }, (_, i) => alt.felder[i] ?? `${ort.einzahl} ${i + 1}`),
    }));
  };

  const eingabe: TurnierEingabe = {
    name,
    sportart,
    teamNamen: teamText.split("\n"),
    einstellungen: e,
    auslosen,
  };
  const fehler = pruefeEingabe(eingabe);
  const teamAnzahl = eingabe.teamNamen.filter((n) => n.trim()).length;

  const vorschau = useMemo(() => {
    if (pruefeEingabe({ ...eingabe, name: "x" }).length) return null;
    const t = erstelleTurnier({ ...eingabe, name: "x", auslosen: false });
    const ende = Math.max(...t.spiele.map((sp) => spielEnde(t, sp)));
    return {
      spiele: t.spiele.length,
      gruppenSpiele: t.spiele.filter((sp) => sp.phase === "gruppe").length,
      ende: new Date(ende).toISOString(),
      runden: dartsRunden(t),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamText, sportart, e]);

  const absenden = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setGesendet(true);
    if (fehler.length) return;
    setSpeichert(true);
    try {
      const t = erstelleTurnier(eingabe);
      await speicher().speichern(t);
      router.push(`/turnier/${t.id}`);
    } catch (err) {
      setSpeicherFehler(fehlerText(err));
      setSpeichert(false);
    }
  };

  return (
    <form onSubmit={absenden} className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold">Neues Turnier</h1>

      <Abschnitt titel="Allgemein">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Name des Turniers</span>
          <input
            className={feldKlasse}
            value={name}
            onChange={(ev) => setName(ev.target.value)}
            placeholder="z. B. Sommercup 2027"
          />
        </label>
        <div>
          <span className="mb-1 block text-sm font-medium">Sportart</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {SPORTART_LISTE.map((s) => (
              <button
                type="button"
                key={s}
                onClick={() => waehleSportart(s)}
                className={`rounded-lg border px-3 py-3 text-left ${
                  sportart === s
                    ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200"
                    : "border-slate-300 bg-white hover:border-slate-400"
                }`}
              >
                <div className="text-2xl">{SPORTARTEN[s].emoji}</div>
                <div className="font-medium">{SPORTARTEN[s].name}</div>
              </button>
            ))}
          </div>
        </div>
      </Abschnitt>

      <Abschnitt titel={`${wer.mehrzahl} (${teamAnzahl})`}>
        <textarea
          className={`${feldKlasse} h-48 font-mono text-sm`}
          value={teamText}
          onChange={(ev) => setTeamText(ev.target.value)}
          placeholder={
            sportart === "darts"
              ? "Ein Spieler pro Zeile\nAnna Beispiel\nMax Muster"
              : "Ein Team pro Zeile\nFC Beispiel\nSV Muster"
          }
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={auslosen}
              onChange={(ev) => setAuslosen(ev.target.checked)}
            />
            {e.format === "schweizer" || e.format === "ko"
              ? "Erste Runde zufällig auslosen"
              : `${wer.mehrzahl} zufällig auf die Gruppen verteilen`}
          </label>
          <button
            type="button"
            className="text-emerald-700 hover:underline"
            onClick={() =>
              setTeamText((sportart === "darts" ? BEISPIEL_SPIELER : BEISPIEL_TEAMS).join("\n"))
            }
          >
            {sportart === "darts" ? "Beispielspieler einfügen" : "Beispielteams einfügen"}
          </button>
        </div>
        {!auslosen && (e.format === "gruppen_ko" || e.format === "gruppen") && (
          <p className="text-xs text-slate-500">
            Ohne Auslosung werden die {wer.mehrzahl} der Reihe nach verteilt (1. {wer.einzahl} →
            Gruppe A, 2. {wer.einzahl} → Gruppe B …). So kannst du Favoriten auf verschiedene
            Gruppen setzen.
          </p>
        )}
      </Abschnitt>

      <Abschnitt titel="Modus">
        <div className="grid gap-2 sm:grid-cols-2">
          {FORMATE.map((f) => (
            <button
              type="button"
              key={f.wert}
              onClick={() => {
                if (f.wert === e.format) return;
                if (f.wert === "schweizer") setAuslosen(true);
                setE((alt) => ({
                  ...alt,
                  format: f.wert,
                  // Schweizer System: 4 Runden, danach Viertelfinale (bei wenigen Teilnehmern kleiner)
                  ...(f.wert === "schweizer"
                    ? {
                        schweizerRunden: teamAnzahl ? Math.min(4, maxSchweizerRunden(teamAnzahl)) : 4,
                        weiterProGruppe: teamAnzahl && teamAnzahl < 12 ? 4 : 8,
                      }
                    : alt.format === "schweizer"
                      ? { schweizerRunden: undefined, weiterProGruppe: 2 }
                      : {}),
                  gruppenAnzahl: f.wert === "gruppen" && alt.format !== "gruppen" ? 1 : alt.gruppenAnzahl,
                }));
              }}
              className={`rounded-lg border px-3 py-3 text-left ${
                e.format === f.wert
                  ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200"
                  : "border-slate-300 bg-white hover:border-slate-400"
              }`}
            >
              <div className="font-medium">{f.name}</div>
              <div className="text-sm text-slate-500">{f.text}</div>
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {e.format === "schweizer" && (
            <>
              <Zahl
                label="Schweizer Runden"
                wert={e.schweizerRunden ?? 4}
                min={1}
                setzen={(v) => setze("schweizerRunden", v)}
              />
              <Zahl
                label="Weiter in die K.-o.-Runde"
                wert={e.weiterProGruppe}
                min={0}
                setzen={(v) => setze("weiterProGruppe", v)}
              />
            </>
          )}
          {(e.format === "gruppen_ko" || e.format === "gruppen") && (
            <Zahl
              label="Anzahl Gruppen"
              wert={e.gruppenAnzahl}
              min={1}
              setzen={(v) => setze("gruppenAnzahl", v)}
            />
          )}
          {e.format === "gruppen_ko" && (
            <Zahl
              label="Weiter pro Gruppe"
              wert={e.weiterProGruppe}
              min={1}
              setzen={(v) => setze("weiterProGruppe", v)}
            />
          )}
          {e.format !== "gruppen" && (
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <input
                type="checkbox"
                checked={e.spielUmPlatz3}
                onChange={(ev) => setze("spielUmPlatz3", ev.target.checked)}
              />
              Spiel um Platz 3
            </label>
          )}
        </div>
        {e.format === "schweizer" && (
          <p className="text-xs text-slate-500">
            Alle stehen in einer Tabelle, niemand scheidet vorher aus. Nach jeder Runde lost du per Knopf
            die nächste aus: Wer ähnlich viele Punkte hat, spielt gegeneinander, aber nie zweimal. Bei
            ungerader Zahl bekommt einer ein Freilos, das als Sieg zählt. Mit 0 bei „Weiter in die
            K.-o.-Runde“ gewinnt der Tabellenerste.
          </p>
        )}
      </Abschnitt>

      {regeln.legsZumSieg !== undefined && (
        <Abschnitt titel="Spielmodus">
          <StartPunkteWahl
            wert={
einheitlicheStartPunkte({ sportart, einstellungen: e }, vorschau?.runden ?? [])
            }
            setzen={(p) => setE((alt) => setzeStartPunkteFuerAlle({ sportart, einstellungen: alt }, p).einstellungen)}
          />
          <div className="text-sm font-medium">Pro Runde</div>
          {vorschau ? (
            <DartsModusEditor
              runden={vorschau.runden}
              modus={(r) => modusFuer({ sportart, einstellungen: e }, r)!}
              setzen={(r, m) => setze("dartsModus", { ...e.dartsModus, [r]: m })}
            />
          ) : (
            <p className="text-sm text-slate-500">
              Die Runden erscheinen hier, sobald genug Spieler eingetragen sind.
            </p>
          )}
          <p className="text-xs text-slate-500">
            Eingetragen wird nur das Ergebnis, z. B. 3:1 Legs oder 2:0 Sätze. Einen Satz gewinnt, wer zuerst 3 Legs hat. Später unter
            Einstellungen änderbar.
            {e.format === "schweizer" &&
              " Nimm in den Schweizer Runden möglichst überall Legs, denn die Tabelle zählt die Differenz über alle Runden zusammen."}
          </p>
        </Abschnitt>
      )}

      <Abschnitt titel={`Zeitplan und ${ort.mehrzahl}`}>
        <div className="grid gap-4 sm:grid-cols-4">
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-sm font-medium">Beginn</span>
            <input
              type="datetime-local"
              className={feldKlasse}
              value={alsLokalesDatum(e.start)}
              onChange={(ev) =>
                ev.target.value && setze("start", new Date(ev.target.value).toISOString())
              }
            />
          </label>
          <Zahl
            label="Spielzeit (Min.)"
            wert={e.spielMinuten}
            min={1}
            setzen={(v) => setze("spielMinuten", v)}
          />
          <Zahl
            label="Pause (Min.)"
            wert={e.pauseMinuten}
            min={0}
            setzen={(v) => setze("pauseMinuten", v)}
          />
        </div>
        <Zahl
          label={`Anzahl ${ort.mehrzahl}`}
          wert={e.felder.length}
          min={1}
          setzen={setzeFeldAnzahl}
        />
        <div className="grid gap-2 sm:grid-cols-4">
          {e.felder.map((f, i) => (
            <input
              key={i}
              className={feldKlasse}
              value={f}
              aria-label={`Name ${ort.einzahl} ${i + 1}`}
              onChange={(ev) =>
                setze(
                  "felder",
                  e.felder.map((x, j) => (j === i ? ev.target.value : x)),
                )
              }
            />
          ))}
        </div>
      </Abschnitt>

      <details className="rounded-xl border border-slate-200 bg-white p-5">
        <summary className="cursor-pointer font-semibold">Punktevergabe</summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Zahl label="Sieg" wert={e.punkteSieg} min={0} setzen={(v) => setze("punkteSieg", v)} />
          {regeln.unentschiedenMoeglich && (
            <Zahl
              label="Unentschieden"
              wert={e.punkteUnentschieden}
              min={0}
              setzen={(v) => setze("punkteUnentschieden", v)}
            />
          )}
          <Zahl
            label="Niederlage"
            wert={e.punkteNiederlage}
            min={0}
            setzen={(v) => setze("punkteNiederlage", v)}
          />
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Bei Punktgleichheit entscheiden {regeln.einheit}-Differenz, mehr{" "}
          {regeln.legsZumSieg !== undefined ? "gewonnene" : "erzielte"}{" "}
          {regeln.einheit}, dann der direkte Vergleich.
          {e.format === "schweizer" &&
            " Beim Schweizer System zählen direkt nach der Differenz die Punkte der bisherigen Gegner (Buchholz)."}
        </p>
      </details>

      {vorschau && (
        <div className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
          <strong>{vorschau.spiele} Spiele</strong>
          {e.format !== "ko" && ` (davon ${vorschau.gruppenSpiele} ${e.format === "schweizer" ? "in den Schweizer Runden" : "in den Gruppen"})`} auf{" "}
          {e.felder.length} {e.felder.length === 1 ? ort.einzahl : ortDativ(ort.mehrzahl)}. Voraussichtliches Ende:{" "}
          <strong>{uhrzeit(vorschau.ende)} Uhr</strong>.
        </div>
      )}

      {gesendet && fehler.length > 0 && (
        <ul className="list-disc rounded-xl bg-red-50 p-4 pl-8 text-sm text-red-700">
          {fehler.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      )}
      {speicherFehler && <p className="text-sm text-red-700">{speicherFehler}</p>}

      <button
        type="submit"
        disabled={speichert}
        className="w-full rounded-lg bg-emerald-600 px-4 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
      >
        {speichert ? "Wird erstellt …" : "Turnier erstellen"}
      </button>
    </form>
  );
}

/** "Felder" → "Feldern", "Boards" bleibt. */
function ortDativ(mehrzahl: string): string {
  return mehrzahl.endsWith("er") ? `${mehrzahl}n` : mehrzahl;
}

function Abschnitt({ titel, children }: { titel: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold">{titel}</h2>
      {children}
    </section>
  );
}

function Zahl({
  label,
  wert,
  min,
  setzen,
}: {
  label: string;
  wert: number;
  min: number;
  setzen: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      <input
        type="number"
        min={min}
        className={feldKlasse}
        value={Number.isFinite(wert) ? wert : ""}
        onChange={(ev) => setzen(ev.target.value === "" ? min : Math.max(min, Number(ev.target.value)))}
      />
    </label>
  );
}
