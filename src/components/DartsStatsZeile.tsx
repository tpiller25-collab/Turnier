"use client";

import { useState } from "react";
import { hatStats, pruefeStats } from "@/lib/turnier/statistik";
import type { DartsStats, Spiel } from "@/lib/turnier/types";

interface Props {
  spiel: Spiel;
  heimName: string;
  gastName: string;
  bearbeitbar: boolean;
  speichern: (e: { statsHeim: DartsStats; statsGast: DartsStats }) => void;
}

type Text = { average: string; hundertachtzig: string; highFinish: string };

const alsText = (s?: DartsStats): Text => ({
  average: s?.average != null ? String(s.average).replace(".", ",") : "",
  hundertachtzig: s?.hundertachtzig?.toString() ?? "",
  highFinish: s?.highFinish?.toString() ?? "",
});

function alsZahl(s: string): number | null | "fehler" {
  const t = s.trim().replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : "fehler";
}

function alsStats(x: Text): DartsStats | string {
  const average = alsZahl(x.average);
  const hundertachtzig = alsZahl(x.hundertachtzig);
  const highFinish = alsZahl(x.highFinish);
  if (average === "fehler" || hundertachtzig === "fehler" || highFinish === "fehler")
    return "Bitte nur Zahlen eintragen.";
  const s: DartsStats = {
    average: average === null ? null : Math.round(average * 100) / 100,
    hundertachtzig,
    highFinish,
  };
  return pruefeStats(s) ?? s;
}

/** Freiwillige Darts-Statistik eines Spiels: Average, 180er, höchstes Finish. */
export function DartsStatsZeile(props: Props) {
  const { spiel } = props;
  // Beim Bearbeiten gilt die eigene Eingabe; sonst Änderungen von außen übernehmen
  const [offen, setOffen] = useState(false);
  const schluessel = offen ? "offen" : JSON.stringify([spiel.statsHeim, spiel.statsGast]);
  return <Innen key={schluessel} {...props} offen={offen} setOffen={setOffen} />;
}

function Innen({
  spiel,
  heimName,
  gastName,
  bearbeitbar,
  speichern,
  offen,
  setOffen,
}: Props & { offen: boolean; setOffen: (o: boolean) => void }) {
  const vorhanden = hatStats(spiel.statsHeim) || hatStats(spiel.statsGast);
  const [heim, setHeim] = useState(() => alsText(spiel.statsHeim));
  const [gast, setGast] = useState(() => alsText(spiel.statsGast));
  const [meldung, setMeldung] = useState<string | null>(null);

  if (!bearbeitbar && !vorhanden) return null;

  const uebernehmen = (): boolean => {
    const h = alsStats(heim);
    const g = alsStats(gast);
    if (typeof h === "string" || typeof g === "string") {
      setMeldung(typeof h === "string" ? h : (g as string));
      return false;
    }
    setMeldung(null);
    if (JSON.stringify(alsText(h)) === JSON.stringify(alsText(spiel.statsHeim)) &&
        JSON.stringify(alsText(g)) === JSON.stringify(alsText(spiel.statsGast)))
      return true;
    speichern({ statsHeim: h, statsGast: g });
    return true;
  };

  if (!bearbeitbar || !offen) {
    return (
      <div className="mt-1 flex items-center justify-center gap-3 text-xs text-slate-500">
        {vorhanden && (
          <>
            <Kurz s={spiel.statsHeim} />
            <span className="text-slate-300">|</span>
            <Kurz s={spiel.statsGast} />
          </>
        )}
        {bearbeitbar && (
          <button type="button" onClick={() => setOffen(true)} className="text-emerald-700 hover:underline">
            📊 {vorhanden ? "bearbeiten" : "Statistik"}
          </button>
        )}
      </div>
    );
  }

  const feld = (wert: Text, setzen: (t: Text) => void, k: keyof Text, label: string, name: string, breit = false) => (
    <label className="flex flex-col items-center gap-0.5">
      <span className="text-[10px] uppercase tracking-wide text-slate-400">{label}</span>
      <input
        inputMode={k === "average" ? "decimal" : "numeric"}
        aria-label={`${label} ${name}`}
        className={`${breit ? "w-16" : "w-11"} h-7 rounded-md border border-slate-300 bg-white text-center text-xs tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200`}
        value={wert[k]}
        onChange={(ev) => setzen({ ...wert, [k]: ev.target.value.replace(/[^0-9.,]/g, "") })}
        onBlur={uebernehmen}
        onKeyDown={(ev) => ev.key === "Enter" && (ev.target as HTMLInputElement).blur()}
      />
    </label>
  );

  const spalte = (wert: Text, setzen: (t: Text) => void, name: string) => (
    <div className="flex flex-col items-center gap-1">
      <span className="max-w-full truncate text-xs font-medium text-slate-600">{name}</span>
      <div className="flex gap-1">
        {feld(wert, setzen, "average", "Avg", name, true)}
        {feld(wert, setzen, "hundertachtzig", "180er", name)}
        {feld(wert, setzen, "highFinish", "Finish", name)}
      </div>
    </div>
  );

  return (
    <div className="mt-2 rounded-md bg-slate-50 p-2">
      <div className="grid grid-cols-2 gap-2">
        {spalte(heim, setHeim, heimName)}
        {spalte(gast, setGast, gastName)}
      </div>
      {meldung && <p className="mt-1 text-center text-xs text-red-600">{meldung}</p>}
      <div className="mt-1 text-center">
        <button type="button" onClick={() => uebernehmen() && setOffen(false)} className="text-xs text-slate-500 hover:underline">
          schließen
        </button>
      </div>
    </div>
  );
}

function Kurz({ s }: { s?: DartsStats }) {
  if (!hatStats(s)) return <span>–</span>;
  const teile = [
    s!.average != null && `Ø ${s!.average.toLocaleString("de-DE")}`,
    s!.hundertachtzig ? `${s!.hundertachtzig}× 180` : null,
    s!.highFinish != null && `HF ${s!.highFinish}`,
  ].filter(Boolean);
  return <span className="tabular-nums">{teile.join(" · ")}</span>;
}
