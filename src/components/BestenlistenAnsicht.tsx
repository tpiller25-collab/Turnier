import { teamName } from "@/lib/turnier/auswertung";
import { bestenlisten, type StatistikZeile } from "@/lib/turnier/statistik";
import type { Turnier } from "@/lib/turnier/types";

interface Liste {
  titel: string;
  icon: string;
  zeilen: StatistikZeile[];
  wert: (z: StatistikZeile) => string;
  info?: (z: StatistikZeile) => string;
}

/** Bestenlisten eines Darts-Turniers: Average, 180er, höchstes Finish. */
export function BestenlistenAnsicht({
  turnier,
  dunkel = false,
  max = 10,
}: {
  turnier: Turnier;
  dunkel?: boolean;
  max?: number;
}) {
  const b = bestenlisten(turnier);
  const listen: Liste[] = [
    {
      titel: "Bester Average",
      icon: "🎯",
      zeilen: b.average,
      wert: (z) => z.average!.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      info: (z) =>
        `${z.spieleMitAverage} ${z.spieleMitAverage === 1 ? "Spiel" : "Spiele"}, bestes ${z.besterAverage!.toLocaleString("de-DE")}`,
    },
    { titel: "Meiste 180er", icon: "💯", zeilen: b.hundertachtzig, wert: (z) => String(z.hundertachtzig) },
    { titel: "Höchstes Finish", icon: "✅", zeilen: b.highFinish, wert: (z) => String(z.highFinish) },
  ];
  const leer = listen.every((l) => l.zeilen.length === 0);

  if (leer)
    return dunkel ? null : (
      <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
        Noch keine Statistiken. Im Spielplan bei einem Spiel auf „📊 Statistik“ tippen und Average,
        180er und höchstes Finish eintragen. Alles ist freiwillig.
      </p>
    );

  return (
    <div className={`grid gap-4 ${dunkel ? "lg:grid-cols-3" : "md:grid-cols-3"}`}>
      {listen.map((l) => (
        <section
          key={l.titel}
          className={`rounded-xl p-4 ${dunkel ? "bg-slate-800" : "border border-slate-200 bg-white"}`}
        >
          <h3 className={`mb-2 font-semibold ${dunkel ? "text-slate-200" : ""}`}>
            {l.icon} {l.titel}
          </h3>
          {l.zeilen.length === 0 ? (
            <p className="text-sm text-slate-400">Noch nichts eingetragen.</p>
          ) : (
            <ol className="space-y-1 text-sm">
              {l.zeilen.slice(0, max).map((z, i) => (
                <li key={z.teamId} className="flex items-baseline gap-2">
                  <span className={`w-5 tabular-nums ${i === 0 ? "font-bold text-amber-500" : "text-slate-400"}`}>
                    {i + 1}.
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {teamName(turnier, z.teamId)}
                    {l.info && !dunkel && <span className="ml-1 text-xs text-slate-400">({l.info(z)})</span>}
                  </span>
                  <span className="font-semibold tabular-nums">{l.wert(z)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      ))}
    </div>
  );
}
