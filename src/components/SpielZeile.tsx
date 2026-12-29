"use client";

import { useState } from "react";
import { anzeigeName, hatErgebnis, siegerSeite, spielBereit, spielEnde, spielTitel } from "@/lib/turnier/auswertung";
import { SPORTARTEN } from "@/lib/turnier/sportarten";
import { einheitName, modusFuerSpiel, modusKurz, pruefeErgebnis } from "@/lib/turnier/darts";
import { liveText } from "@/lib/turnier/scoreboard";
import type { Spiel, Turnier } from "@/lib/turnier/types";
import { uhrzeit } from "@/lib/format";
import { DartsStatsZeile } from "./DartsStatsZeile";

export type ErgebnisEingabe = Partial<
  Pick<Spiel, "toreHeim" | "toreGast" | "entscheidungHeim" | "entscheidungGast" | "statsHeim" | "statsGast" | "feld">
>;

interface Props {
  turnier: Turnier;
  spiel: Spiel;
  bearbeitbar: boolean;
  jetzt: number;
  speichern: (spielId: string, e: ErgebnisEingabe) => void;
}

function zahl(s: string): number | null {
  if (s.trim() === "") return null;
  const n = Number(s);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

export function SpielZeile(props: Props) {
  // Bei Änderungen von außen (anderer Tab, anderes Gerät) die Eingabe neu aufbauen
  const { spiel } = props;
  const schluessel = [spiel.toreHeim, spiel.toreGast, spiel.entscheidungHeim, spiel.entscheidungGast].join("|");
  return <SpielZeileInnen key={schluessel} {...props} />;
}

function SpielZeileInnen({ turnier, spiel, bearbeitbar, jetzt, speichern }: Props) {
  const regeln = SPORTARTEN[turnier.sportart];
  const modus = modusFuerSpiel(turnier, spiel);
  const einheit = modus ? einheitName({ ...modus, zumSieg: 2 }) : regeln.einheit;
  const heim = anzeigeName(turnier, spiel.heim);
  const gast = anzeigeName(turnier, spiel.gast);
  const bereit = spielBereit(turnier, spiel);
  const [h, setH] = useState(spiel.toreHeim?.toString() ?? "");
  const [g, setG] = useState(spiel.toreGast?.toString() ?? "");
  const [eh, setEh] = useState(spiel.entscheidungHeim?.toString() ?? "");
  const [eg, setEg] = useState(spiel.entscheidungGast?.toString() ?? "");
  const [meldung, setMeldung] = useState<string | null>(null);

  const beginn = new Date(spiel.beginn).getTime();
  const laeuft =
    !hatErgebnis(spiel) && (!!spiel.live || (jetzt >= beginn && jetzt < spielEnde(turnier, spiel)));
  const sieger = siegerSeite(spiel);
  const gleichstand = zahl(h) !== null && zahl(h) === zahl(g);
  const brauchtEntscheidung = spiel.phase === "ko" && gleichstand && regeln.entscheidung !== null;

  const uebernehmen = () => {
    const th = zahl(h);
    const tg = zahl(g);
    if ((h.trim() !== "" && th === null) || (g.trim() !== "" && tg === null)) {
      setMeldung("Bitte nur ganze Zahlen ab 0 eingeben.");
      return;
    }
    if (th === null || tg === null) {
      if (th === null && tg === null && hatErgebnis(spiel)) {
        speichern(spiel.id, { toreHeim: null, toreGast: null, entscheidungHeim: null, entscheidungGast: null });
      }
      setMeldung(null);
      return;
    }
    if (th === tg && !regeln.unentschiedenMoeglich) {
      setMeldung(`Im ${regeln.name} gibt es kein Unentschieden.`);
      return;
    }
    const ungueltig = pruefeErgebnis(turnier, spiel, th, tg);
    if (ungueltig) {
      setMeldung(ungueltig);
      return;
    }
    let entscheidung = { entscheidungHeim: null as number | null, entscheidungGast: null as number | null };
    if (spiel.phase === "ko" && th === tg && regeln.entscheidung) {
      const a = zahl(eh);
      const b = zahl(eg);
      if (a === null || b === null || a === b) {
        setMeldung(`Unentschieden: Bitte das Ergebnis im ${regeln.entscheidung} eintragen.`);
        return;
      }
      entscheidung = { entscheidungHeim: a, entscheidungGast: b };
    }
    setMeldung(null);
    if (
      th === spiel.toreHeim &&
      tg === spiel.toreGast &&
      entscheidung.entscheidungHeim === (spiel.entscheidungHeim ?? null) &&
      entscheidung.entscheidungGast === (spiel.entscheidungGast ?? null)
    )
      return;
    speichern(spiel.id, { toreHeim: th, toreGast: tg, ...entscheidung });
  };

  const tasten = (ev: React.KeyboardEvent) => {
    if (ev.key === "Enter") (ev.target as HTMLInputElement).blur();
  };

  const eingabe = (wert: string, setzen: (s: string) => void, label: string, klein = false) => (
    <input
      inputMode="numeric"
      aria-label={label}
      className={`${klein ? "h-7 w-9 text-xs" : "h-9 w-11"} rounded-md border border-slate-300 bg-white text-center font-semibold tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200`}
      value={wert}
      onChange={(ev) => setzen(ev.target.value.replace(/[^0-9]/g, ""))}
      onBlur={uebernehmen}
      onKeyDown={tasten}
    />
  );

  const name = (n: { name: string; fest: boolean }, gewonnen: boolean, rechts = false) => (
    <span
      className={`min-w-0 flex-1 truncate ${rechts ? "text-left" : "text-right"} ${
        n.fest ? (gewonnen ? "font-semibold" : "") : "italic text-slate-400"
      }`}
      title={n.name}
    >
      {n.name}
    </span>
  );

  const titel = spielTitel(turnier, spiel);

  return (
    <div
      className={`rounded-lg border px-3 py-2 ${
        laeuft ? "border-amber-400 bg-amber-50" : "border-slate-200 bg-white"
      }`}
    >
      <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
        <span>
          {uhrzeit(spiel.beginn)} ·{" "}
          {/* Läuft das Spiel am Scoreboard, bestimmt das Gerät dort, an welchem Board es steht */}
          {bearbeitbar && !hatErgebnis(spiel) && !spiel.live && turnier.einstellungen.felder.length > 1 ? (
            <select
              aria-label={`${regeln.ort.einzahl} für ${heim.name} gegen ${gast.name}`}
              className="rounded border border-slate-300 bg-white px-1 py-0.5"
              value={spiel.feld}
              onChange={(ev) => speichern(spiel.id, { feld: Number(ev.target.value) })}
            >
              {turnier.einstellungen.felder.map((name, i) => (
                <option key={i} value={i}>
                  {name}
                </option>
              ))}
            </select>
          ) : (
            (turnier.einstellungen.felder[spiel.feld] ?? `${regeln.ort.einzahl} ${spiel.feld + 1}`)
          )}
        </span>
        <span className="flex items-center gap-2">
          {laeuft && (
            <span className="flex items-center gap-1 font-semibold text-amber-700">
              <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" /> läuft{spiel.live && ` ${liveText(spiel.live)}`}
            </span>
          )}
          {titel}
          {modus && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">{modusKurz(modus)}</span>}
        </span>
      </div>
      <div className="flex items-center gap-2">
        {name(heim, sieger === "heim")}
        {bearbeitbar && bereit ? (
          <div className="flex items-center gap-1">
            {eingabe(h, setH, `${einheit} ${heim.name}`)}
            <span className="text-slate-400">:</span>
            {eingabe(g, setG, `${einheit} ${gast.name}`)}
          </div>
        ) : (
          <span className="w-24 text-center font-semibold tabular-nums">
            {hatErgebnis(spiel) ? `${spiel.toreHeim} : ${spiel.toreGast}` : "– : –"}
          </span>
        )}
        {name(gast, sieger === "gast", true)}
      </div>
      {(brauchtEntscheidung || (spiel.entscheidungHeim != null && !bearbeitbar)) && (
        <div className="mt-2 flex items-center justify-center gap-1 text-xs text-slate-600">
          <span>{regeln.entscheidung}:</span>
          {bearbeitbar ? (
            <>
              {eingabe(eh, setEh, `${regeln.entscheidung} ${heim.name}`, true)}
              <span>:</span>
              {eingabe(eg, setEg, `${regeln.entscheidung} ${gast.name}`, true)}
            </>
          ) : (
            <span className="font-semibold">
              {spiel.entscheidungHeim} : {spiel.entscheidungGast}
            </span>
          )}
        </div>
      )}
      {meldung && <p className="mt-1 text-center text-xs text-red-600">{meldung}</p>}
      {modus && bereit && (
        <DartsStatsZeile
          spiel={spiel}
          singleOut={modus.out === "single"}
          heimName={heim.name}
          gastName={gast.name}
          bearbeitbar={bearbeitbar}
          speichern={(e) => speichern(spiel.id, e)}
        />
      )}
    </div>
  );
}
