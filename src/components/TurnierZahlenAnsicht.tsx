import { feldText } from "@/lib/turnier/scoreboard";
import { turnierZahlen } from "@/lib/turnier/turnierZahlen";
import type { Turnier } from "@/lib/turnier/types";

const zahl = (n: number) => n.toLocaleString("de-DE");

/** Zahlen zum ganzen Turnier: Summen, Auszeichnungen und wohin die Pfeile flogen. Nur Darts. */
export function TurnierZahlenAnsicht({ turnier, dunkel = false }: { turnier: Turnier; dunkel?: boolean }) {
  const z = turnier.sportart === "darts" ? turnierZahlen(turnier) : null;
  if (!z) return null;
  const karte = dunkel ? "rounded-lg bg-tafel p-4 ring-1 ring-tafel-hell" : "rounded-xl border border-slate-200 bg-white p-4";
  const matt = dunkel ? "text-sisal-matt" : "text-slate-500";
  const titel = dunkel ? "mb-3 text-xl font-bold" : "mb-3 font-semibold";
  const summen: [string, number][] = [
    ["Pfeile geworfen", z.wuerfe.darts],
    ["Punkte erzielt", z.wuerfe.punkte],
    ["180er", z.hundertachtzig],
    ["Aufnahmen ab 100", z.wuerfe.ab100 + z.wuerfe.ab140 + z.hundertachtzig],
  ];
  const balken = (liste: { name: string; darts: number; info?: string }[]) => {
    const max = Math.max(1, ...liste.map((x) => x.darts));
    return (
      <ul className="space-y-2.5">
        {liste.map((x) => (
          <li key={x.name}>
            <div className="flex justify-between gap-3">
              <span className="min-w-0 truncate">{x.name}</span>
              <span className="shrink-0 font-semibold tabular-nums">
                {zahl(x.darts)}
                {x.info && <span className={`ml-2 font-normal ${matt}`}>{x.info}</span>}
              </span>
            </div>
            <div className={`mt-1 h-2.5 rounded-full ${dunkel ? "bg-tafel-hell" : "bg-slate-100"}`}>
              <div
                className={`h-full rounded-full ${dunkel ? "bg-messing" : "bg-emerald-600"}`}
                style={{ width: `${(x.darts / max) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <section aria-label="Turnier in Zahlen" className="space-y-3">
      <h2 className={dunkel ? "text-3xl font-bold" : "text-xl font-bold"}>Turnier in Zahlen</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {summen.map(([name, n]) => (
          <div key={name} className={karte}>
            <div className={`font-bold leading-none tabular-nums ${dunkel ? "text-5xl" : "text-3xl"}`}>{zahl(n)}</div>
            <div className={`mt-1.5 ${matt}`}>{name}</div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {z.auszeichnungen.map((a) => (
          <div key={a.titel} className={`min-w-0 ${karte}`}>
            <div className={matt}>
              {a.icon} {a.titel}
            </div>
            <div className={`font-bold wrap-anywhere ${dunkel ? "text-2xl" : "text-lg"}`}>{a.namen.join(", ")}</div>
            <div className="tabular-nums">{a.wert}</div>
          </div>
        ))}
      </div>
      <h3 className={dunkel ? "pt-2 text-2xl font-bold" : "pt-2 text-lg font-bold"}>Wo sind die meisten Pfeile geflogen?</h3>
      <div className="grid gap-3 lg:grid-cols-2">
        <div className={karte}>
          <h4 className={titel}>Nach Ziel</h4>
          {balken(z.ziele.map((x) => ({ ...x, info: `${Math.round((x.darts / z.wuerfe.darts) * 100)} %` })))}
        </div>
        <div className={karte}>
          <h4 className={titel}>Nach Board</h4>
          {balken(z.boards.map((b) => ({ ...b, info: b.spiele === 1 ? "1 Spiel" : `${b.spiele} Spiele` })))}
        </div>
        {z.mitFeld > 0 && (
          <div className={`lg:col-span-2 ${karte}`}>
            <h4 className={titel}>Trefferbild</h4>
            <Trefferbild felder={z.wuerfe.felder!} dunkel={dunkel} />
            {z.mitFeld < z.wuerfe.darts && (
              <p className={`mt-3 ${matt}`}>
                Aus {zahl(z.mitFeld)} von {zahl(z.wuerfe.darts)} Pfeilen. Für ältere Spiele ist das genaue Feld nicht gespeichert.
              </p>
            )}
          </div>
        )}
      </div>
      {z.gezaehlt < z.gespielt && (
        <p className={matt}>
          Gezählt aus {z.gezaehlt} von {z.gespielt} Spielen, die am Scoreboard liefen.
        </p>
      )}
    </section>
  );
}

const REIHENFOLGE = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

function stueck(innen: number, aussen: number, mitte: number): string {
  const p = (r: number, grad: number) => {
    const w = ((grad - 90) * Math.PI) / 180;
    return `${(r * Math.cos(w)).toFixed(2)} ${(r * Math.sin(w)).toFixed(2)}`;
  };
  const [von, bis] = [mitte - 9, mitte + 9];
  return `M${p(innen, von)}L${p(aussen, von)}A${aussen} ${aussen} 0 0 1 ${p(aussen, bis)}L${p(innen, bis)}A${innen} ${innen} 0 0 0 ${p(innen, von)}Z`;
}

/** Dartscheibe, auf der oft getroffene Felder heller leuchten. Ringe breiter als echt, damit man sie sieht. */
function Trefferbild({ felder, dunkel }: { felder: Record<string, number>; dunkel: boolean }) {
  const aufScheibe = Object.entries(felder).filter(([k]) => k !== "0");
  const max = Math.max(1, ...aufScheibe.map(([, n]) => n));
  const top = [...aufScheibe].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const feld = (k: string) => {
    const n = felder[k] ?? 0;
    // Wurzel, damit auch seltene Felder erkennbar bleiben
    return { fill: "#eab94d", fillOpacity: n ? 0.12 + 0.88 * Math.sqrt(n / max) : 0.03, name: `${feldText(k)}: ${n}` };
  };
  const pfad = (k: string, d: string) => {
    const { name, ...farbe } = feld(k);
    return (
      <path key={d} d={d} {...farbe} stroke="#3b4d44" strokeWidth={0.5}>
        <title>{name}</title>
      </path>
    );
  };
  const kreis = (k: string, r: number) => {
    const { name, ...farbe } = feld(k);
    return (
      <g>
        <circle r={r} fill="#0b1411" />
        <circle r={r} {...farbe} stroke="#3b4d44" strokeWidth={0.5}>
          <title>{name}</title>
        </circle>
      </g>
    );
  };
  return (
    <div className="flex flex-col items-center gap-6 md:flex-row md:justify-center">
      <svg viewBox="-116 -116 232 232" role="img" aria-label="Dartscheibe mit Trefferhäufigkeit" className="w-full max-w-md">
        <circle r={115} fill="#0b1411" />
        {REIHENFOLGE.map((n, i) => {
          const m = i * 18;
          const w = ((m - 90) * Math.PI) / 180;
          return (
            <g key={n}>
              {pfad(`S${n}`, stueck(13, 53, m))}
              {pfad(`T${n}`, stueck(53, 63, m))}
              {pfad(`S${n}`, stueck(63, 90, m))}
              {pfad(`D${n}`, stueck(90, 100, m))}
              <text
                x={107.5 * Math.cos(w)}
                y={107.5 * Math.sin(w)}
                fill="#f4ebd9"
                fontSize={9}
                fontWeight={700}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {n}
              </text>
            </g>
          );
        })}
        {kreis("S25", 13)}
        {kreis("D25", 6)}
      </svg>
      <ol className="w-full max-w-60">
        {top.map(([k, n], i) => (
          <li
            key={k}
            className={`flex justify-between gap-4 border-b py-1.5 ${dunkel ? "border-tafel-hell text-xl" : "border-slate-100"}`}
          >
            <span>
              {i + 1}. <span className="font-semibold">{feldText(k)}</span>
            </span>
            <span className="tabular-nums">{zahl(n)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
