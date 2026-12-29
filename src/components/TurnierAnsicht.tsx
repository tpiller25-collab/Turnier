"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useJetzt, useKonto, useTurnier } from "@/lib/useTurnier";
import { speicher } from "@/lib/speicher";
import { SPORTARTEN } from "@/lib/turnier/sportarten";
import { dartsRunden, einheitlicheStartPunkte, modusFuer, setzeStartPunkteFuerAlle, startPunkteText } from "@/lib/turnier/darts";
import { DartsModusEditor } from "./DartsModusEditor";
import { StartPunkteWahl } from "./StartPunkteWahl";
import { BestenlistenAnsicht } from "./BestenlistenAnsicht";
import { SpielerAnalyseAnsicht } from "./SpielerAnalyseAnsicht";
import { fortschritt, loeseAuf, turnierSieger } from "@/lib/turnier/auswertung";
import { erstelleSpielplan } from "@/lib/turnier/generator";
import type { Spiel, Turnier } from "@/lib/turnier/types";
import { datum, uhrzeit } from "@/lib/format";
import { SpielZeile, type ErgebnisEingabe } from "./SpielZeile";
import { TabelleAnsicht } from "./TabelleAnsicht";
import { AuslosungsShow } from "./show/AuslosungsShow";
import { KoShowKnopf } from "./show/KoShowKnopf";
import { SchweizerSteuerung } from "./SchweizerSteuerung";
import { BilderSteuerung } from "./BilderSteuerung";
import { TurnierZahlenAnsicht } from "./TurnierZahlenAnsicht";
import { EndstandAnsicht } from "./EndstandAnsicht";
import { KoBaum } from "./KoBaum";
import { PlatzierungsSteuerung } from "./PlatzierungsSteuerung";

type Reiter = "endstand" | "spielplan" | "tabellen" | "ko" | "statistik" | "einstellungen";

export function TurnierAnsicht({ id }: { id: string }) {
  const { turnier, status, darfBearbeiten, fehler, aendern } = useTurnier(id);
  const [reiter, setReiter] = useState<Reiter>("spielplan");
  const jetzt = useJetzt();
  const konto = useKonto();

  if (status === "laedt") return <p className="text-slate-500">Lädt …</p>;
  if (status === "fehlt" || !turnier)
    return (
      <div className="rounded-xl bg-white p-8 text-center">
        <p className="font-semibold">Dieses Turnier gibt es nicht (mehr).</p>
        <Link href="/" className="mt-2 inline-block text-emerald-700 hover:underline">
          Zur Übersicht
        </Link>
      </div>
    );

  const regeln = SPORTARTEN[turnier.sportart];
  const f = fortschritt(turnier);
  const hatGruppen = turnier.gruppen.length > 0;
  const hatKo = turnier.spiele.some((sp) => sp.phase === "ko");

  const speichereErgebnis = (spielId: string, e: ErgebnisEingabe) =>
    aendern((t) => {
      const sp = t.spiele.find((x) => x.id === spielId);
      if (sp) Object.assign(sp, e);
      return t;
    });

  const reiterListe: { wert: Reiter; name: string }[] = [
    { wert: "spielplan", name: "Spielplan" },
    ...(turnierSieger(turnier) ? [{ wert: "endstand" as const, name: "🏆 Endstand" }] : []),
    ...(hatGruppen ? [{ wert: "tabellen" as const, name: turnier.einstellungen.format === "schweizer" ? "Tabelle" : "Tabellen" }] : []),
    ...(hatKo ? [{ wert: "ko" as const, name: "K.-o.-Runde" }] : []),
    ...(turnier.sportart === "darts" ? [{ wert: "statistik" as const, name: "Statistik" }] : []),
    ...(darfBearbeiten ? [{ wert: "einstellungen" as const, name: "Einstellungen" }] : []),
  ];

  return (
    <div className="space-y-5">
      <AuslosungsShow turnier={turnier} />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-sm text-slate-500">
            {regeln.emoji} {regeln.name}
            {startPunkteText(turnier) && ` · ${startPunkteText(turnier)}`} · {datum(turnier.einstellungen.start)}
          </div>
          <h1 className="text-2xl font-bold">{turnier.name}</h1>
          <div className="mt-2 flex items-center gap-2 text-sm text-slate-600">
            <div className="h-2 w-40 overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${f.gesamt ? (f.gespielt / f.gesamt) * 100 : 0}%` }}
              />
            </div>
            {f.gespielt} von {f.gesamt} Spielen gespielt
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <LinkKopieren />
          {turnier.sportart === "darts" && darfBearbeiten && (
            <Link
              href={`/turnier/${turnier.id}/boards`}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50"
            >
              🎯 Scoreboard
            </Link>
          )}
          <Link
            href={`/turnier/${turnier.id}/aushang`}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50"
          >
            📱 QR-Code
          </Link>
          <Link
            href={`/turnier/${turnier.id}/live`}
            target="_blank"
            className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-700"
          >
            📺 Live-Ansicht
          </Link>
        </div>
      </div>

      {fehler && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{fehler}</p>}
      {!darfBearbeiten && konto?.anonym && (
        <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-600">
          Du siehst dieses Turnier als Zuschauer. Ist es deins?{" "}
          <Link href="/anmelden" className="font-semibold text-emerald-700 hover:underline">
            Melde dich an
          </Link>
          , um Ergebnisse einzutragen.
        </p>
      )}

      <nav className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-slate-200">
        {reiterListe.map((r) => (
          <button
            key={r.wert}
            onClick={() => setReiter(r.wert)}
            className={`whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium ${
              reiter === r.wert
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {r.name}
          </button>
        ))}
      </nav>

      {(reiter === "spielplan" || reiter === "tabellen") && (
        <SchweizerSteuerung turnier={turnier} bearbeitbar={darfBearbeiten} aendern={aendern} />
      )}
      {(reiter === "spielplan" || reiter === "ko") && darfBearbeiten && (
        <KoShowKnopf turnier={turnier} aendern={aendern} />
      )}
      {reiter === "spielplan" && (
        <Spielplan
          turnier={turnier}
          bearbeitbar={darfBearbeiten}
          jetzt={jetzt}
          speichern={speichereErgebnis}
        />
      )}
      {reiter === "endstand" && (
        <div className="space-y-8">
          <EndstandAnsicht turnier={turnier} />
          <TurnierZahlenAnsicht turnier={turnier} />
        </div>
      )}
      {reiter === "tabellen" && (
        <div className={`grid gap-4 ${turnier.gruppen.length > 1 ? "md:grid-cols-2" : "max-w-2xl"}`}>
          {turnier.gruppen.map((g) => (
            <TabelleAnsicht key={g.id} turnier={turnier} gruppe={g} />
          ))}
        </div>
      )}
      {reiter === "ko" && darfBearbeiten && <PlatzierungsSteuerung turnier={turnier} aendern={aendern} />}
      {reiter === "ko" && <KoBaum turnier={turnier} />}
      {reiter === "statistik" && (
        <div className="space-y-6">
          <TurnierZahlenAnsicht turnier={turnier} />
          <BestenlistenAnsicht turnier={turnier} />
          <SpielerAnalyseAnsicht turnier={turnier} />
        </div>
      )}
      {reiter === "einstellungen" && darfBearbeiten && (
        <EinstellungenAnsicht turnier={turnier} aendern={aendern} />
      )}
    </div>
  );
}

function Spielplan({
  turnier,
  bearbeitbar,
  jetzt,
  speichern,
}: {
  turnier: Turnier;
  bearbeitbar: boolean;
  jetzt: number;
  speichern: (spielId: string, e: ErgebnisEingabe) => void;
}) {
  const [teamFilter, setTeamFilter] = useState("");
  const slots = useMemo(() => {
    const gefiltert = teamFilter
      ? turnier.spiele.filter(
          (sp) => loeseAuf(turnier, sp.heim) === teamFilter || loeseAuf(turnier, sp.gast) === teamFilter,
        )
      : turnier.spiele;
    const map = new Map<string, Spiel[]>();
    for (const sp of [...gefiltert].sort((a, b) => a.beginn.localeCompare(b.beginn) || a.feld - b.feld)) {
      map.set(sp.beginn, [...(map.get(sp.beginn) ?? []), sp]);
    }
    return [...map.entries()];
  }, [turnier, teamFilter]);

  const wer = SPORTARTEN[turnier.sportart].teilnehmer;
  const felder = turnier.einstellungen.felder.length;
  const spalten = felder >= 3 ? "lg:grid-cols-3 md:grid-cols-2" : felder === 2 ? "md:grid-cols-2" : "";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          value={teamFilter}
          onChange={(e) => setTeamFilter(e.target.value)}
          aria-label={`Nach ${wer.einzahl} filtern`}
        >
          <option value="">Alle {wer.mehrzahl}</option>
          {[...turnier.teams]
            .sort((a, b) => a.name.localeCompare(b.name, "de"))
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
        </select>
        {bearbeitbar && (
          <p className="text-xs text-slate-500">
            Ergebnis eintippen, mit Enter oder Klick daneben wird gespeichert.
          </p>
        )}
      </div>
      {slots.length === 0 && <p className="text-slate-500">Keine Spiele gefunden.</p>}
      {slots.map(([beginn, spiele]) => (
        <section key={beginn}>
          <h3 className="mb-2 text-sm font-semibold text-slate-600">{uhrzeit(beginn)} Uhr</h3>
          <div className={`grid grid-cols-1 gap-2 ${spalten}`}>
            {spiele.map((sp) => (
              <SpielZeile
                key={sp.id}
                turnier={turnier}
                spiel={sp}
                bearbeitbar={bearbeitbar}
                jetzt={jetzt}
                speichern={speichern}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function LinkKopieren() {
  const [kopiert, setKopiert] = useState(false);
  return (
    <button
      onClick={async () => {
        await navigator.clipboard.writeText(window.location.href);
        setKopiert(true);
        setTimeout(() => setKopiert(false), 2000);
      }}
      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50"
    >
      {kopiert ? "✓ Kopiert" : "🔗 Link kopieren"}
    </button>
  );
}

function EinstellungenAnsicht({
  turnier,
  aendern,
}: {
  turnier: Turnier;
  aendern: (fn: (t: Turnier) => Turnier) => Promise<void>;
}) {
  const router = useRouter();
  const regeln = SPORTARTEN[turnier.sportart];
  const eingabe =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200";

  return (
    <div className="max-w-2xl space-y-6">
      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Namen</h2>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Turniername</span>
          <TextFeld
            klasse={eingabe}
            wert={turnier.name}
            speichern={(v) => aendern((t) => ({ ...t, name: v }))}
          />
        </label>
        <div>
          <span className="mb-1 block text-sm font-medium">{regeln.teilnehmer.mehrzahl}</span>
          <div className="grid gap-2 sm:grid-cols-2">
            {turnier.teams.map((team) => (
              <TextFeld
                key={team.id}
                klasse={eingabe}
                wert={team.name}
                speichern={(v) =>
                  aendern((t) => {
                    t.teams.find((x) => x.id === team.id)!.name = v;
                    return t;
                  })
                }
              />
            ))}
          </div>
        </div>
        <div>
          <span className="mb-1 block text-sm font-medium">{regeln.ort.mehrzahl}</span>
          <div className="grid gap-2 sm:grid-cols-2">
            {turnier.einstellungen.felder.map((feld, i) => (
              <TextFeld
                key={i}
                klasse={eingabe}
                wert={feld}
                speichern={(v) =>
                  aendern((t) => {
                    t.einstellungen.felder[i] = v;
                    return t;
                  })
                }
              />
            ))}
          </div>
        </div>
      </section>

      {regeln.legsZumSieg !== undefined && (
        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold">Spielmodus</h2>
          <StartPunkteWahl
            wert={einheitlicheStartPunkte(turnier)}
            setzen={(p) => aendern((t) => setzeStartPunkteFuerAlle(t, p))}
          />
          <div className="text-sm font-medium">Pro Runde</div>
          <DartsModusEditor
            runden={dartsRunden(turnier)}
            modus={(r) => modusFuer(turnier, r)!}
            setzen={(r, m) =>
              aendern((t) => {
                t.einstellungen.dartsModus = { ...t.einstellungen.dartsModus, [r]: m };
                return t;
              })
            }
          />
          <p className="text-xs text-slate-500">
            Bereits eingetragene Ergebnisse bleiben stehen. Gilt für alle neuen Eingaben.
          </p>
        </section>
      )}

      <BilderSteuerung turnier={turnier} aendern={aendern} />

      <section className="space-y-3 rounded-xl border border-red-200 bg-white p-5">
        <h2 className="font-semibold text-red-700">Gefahrenzone</h2>
        <ZweiStufenKnopf
          text="Spielplan neu erstellen"
          bestaetigung="Wirklich? Alle Ergebnisse werden gelöscht."
          ausfuehren={() => aendern((t) => ({ ...t, spiele: erstelleSpielplan(t) }))}
        />
        <ZweiStufenKnopf
          text="Turnier löschen"
          bestaetigung="Wirklich endgültig löschen?"
          ausfuehren={async () => {
            await speicher().loeschen(turnier.id);
            router.push("/");
          }}
        />
      </section>
    </div>
  );
}

function TextFeld({
  wert,
  speichern,
  klasse,
}: {
  wert: string;
  speichern: (v: string) => void;
  klasse: string;
}) {
  const [text, setText] = useState(wert);
  return (
    <input
      className={klasse}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const v = text.trim();
        if (v && v !== wert) speichern(v);
        else setText(wert);
      }}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
    />
  );
}

function ZweiStufenKnopf({
  text,
  bestaetigung,
  ausfuehren,
}: {
  text: string;
  bestaetigung: string;
  ausfuehren: () => void | Promise<void>;
}) {
  const [frage, setFrage] = useState(false);
  if (!frage)
    return (
      <button
        onClick={() => setFrage(true)}
        className="block rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
      >
        {text}
      </button>
    );
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-red-700">{bestaetigung}</span>
      <button
        onClick={async () => {
          await ausfuehren();
          setFrage(false);
        }}
        className="rounded-lg bg-red-600 px-3 py-2 font-semibold text-white hover:bg-red-700"
      >
        Ja
      </button>
      <button onClick={() => setFrage(false)} className="rounded-lg px-3 py-2 hover:bg-slate-100">
        Abbrechen
      </button>
    </div>
  );
}
