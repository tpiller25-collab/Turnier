"use client";

import { anzahlWeiter, gruppeAbgeschlossen, gruppenTitel, tabelle, teamName } from "@/lib/turnier/auswertung";
import { SPORTARTEN } from "@/lib/turnier/sportarten";
import { einheitName, modusFuer } from "@/lib/turnier/darts";
import type { Gruppe, Turnier } from "@/lib/turnier/types";
import { SpielerName, useSpielerDialog } from "./SpielerDialog";

export function TabelleAnsicht({
  turnier,
  gruppe,
  dunkel = false,
}: {
  turnier: Turnier;
  gruppe: Gruppe;
  dunkel?: boolean;
}) {
  const zeilen = tabelle(turnier, gruppe.id);
  const regeln = SPORTARTEN[turnier.sportart];
  const modus = modusFuer(turnier, "gruppe");
  const einheit = modus ? einheitName({ ...modus, zumSieg: 2 }) : regeln.einheit;
  const weiter = anzahlWeiter(turnier);
  const fertig = gruppeAbgeschlossen(turnier, gruppe.id);
  const schweizer = turnier.einstellungen.format === "schweizer";
  // Spielerkarte gibt es bei Darts (Einzelspieler mit Statistik)
  const klickbar = turnier.sportart === "darts";
  const { zeigen, dialog } = useSpielerDialog(turnier);

  return (
    <div
      className={`overflow-hidden rounded-xl border ${
        dunkel ? "border-slate-700 bg-slate-800" : "border-slate-200 bg-white"
      }`}
    >
      <div
        className={`flex items-center justify-between px-4 py-2 font-semibold ${
          dunkel ? "bg-slate-700" : "bg-slate-100"
        }`}
      >
        <span>{gruppenTitel(turnier, gruppe.id)}</span>
        {fertig && <span className="text-xs font-normal opacity-70">abgeschlossen</span>}
      </div>
      <table className="w-full text-sm tabular-nums">
        <thead className={dunkel ? "text-slate-400" : "text-slate-500"}>
          <tr className="text-xs">
            <th className="w-8 py-1.5 pl-3 text-left">#</th>
            <th className="py-1.5 text-left">{regeln.teilnehmer.einzahl}</th>
            <th className="px-1 text-center" title="Spiele">Sp</th>
            <th className="hidden px-1 text-center sm:table-cell" title="Siege">S</th>
            {regeln.unentschiedenMoeglich && (
              <th className="hidden px-1 text-center sm:table-cell" title="Unentschieden">U</th>
            )}
            <th className="hidden px-1 text-center sm:table-cell" title="Niederlagen">N</th>
            <th className="px-1 text-center" title={einheit}>{einheit === regeln.einheit ? regeln.einheitKurz : einheit}</th>
            <th className="px-1 text-center" title="Differenz">Diff</th>
            {schweizer && (
              <th className="px-1 text-center" title="Buchholz: Punkte aller bisherigen Gegner">BH</th>
            )}
            <th className="px-3 text-right" title="Punkte">Pkt</th>
          </tr>
        </thead>
        <tbody>
          {zeilen.map((z, i) => (
            <tr
              key={z.teamId}
              className={`border-t ${dunkel ? "border-slate-700" : "border-slate-100"} ${
                i < weiter ? (dunkel ? "bg-emerald-900/40" : "bg-emerald-50") : ""
              }`}
            >
              <td className="py-1.5 pl-3 pr-1">{i + 1}.</td>
              <td className="w-full max-w-0 truncate py-1.5 pr-1 font-medium">
                {klickbar ? (
                  <SpielerName
                    name={teamName(turnier, z.teamId) ?? ""}
                    zeigen={() => zeigen(z.teamId)}
                    dunkel={dunkel}
                  />
                ) : (
                  teamName(turnier, z.teamId)
                )}
              </td>
              <td className="px-1 text-center">{z.spiele}</td>
              <td className="hidden px-1 text-center sm:table-cell">{z.siege}</td>
              {regeln.unentschiedenMoeglich && (
                <td className="hidden px-1 text-center sm:table-cell">{z.unentschieden}</td>
              )}
              <td className="hidden px-1 text-center sm:table-cell">{z.niederlagen}</td>
              <td className="px-1 text-center">
                {z.plus}:{z.minus}
              </td>
              <td className="px-1 text-center">{z.differenz > 0 ? `+${z.differenz}` : z.differenz}</td>
              {schweizer && <td className="px-1 text-center">{z.buchholz}</td>}
              <td className="px-3 text-right font-bold">{z.punkte}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {schweizer && (
        <p className={`px-3 py-2 text-xs ${dunkel ? "text-slate-400" : "text-slate-500"}`}>
          {weiter > 0 && `Die ersten ${weiter} kommen weiter. `}Ein Freilos zählt als Sieg ohne {einheit}. Bei
          Punktgleichheit entscheidet die Differenz, dann BH (Punkte aller bisherigen Gegner).
        </p>
      )}
      {dialog}
    </div>
  );
}
