"use client";

import { teamName } from "@/lib/turnier/auswertung";
import { bestenlisten, HIGH_FINISH_AB, QUOTE_AB, type AufnahmenZeile, type WurfZeile } from "@/lib/turnier/statistik";
import type { Turnier } from "@/lib/turnier/types";
import { SpielerName, useSpielerDialog } from "./SpielerDialog";

interface Eintrag {
  key: string;
  teamId: string;
  wert: string;
  info?: string;
}

interface Liste {
  titel: string;
  icon: string;
  zeilen: Eintrag[];
  leer?: string;
}

const LISTE_180 = "Meiste 180er";
const KARTE_DUNKEL = "rounded-lg bg-tafel px-4 py-3 ring-1 ring-tafel-hell";
const KARTE_HELL = "rounded-xl border border-slate-200 bg-white p-4";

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
  const { zeigen, dialog } = useSpielerDialog(turnier);
  const zahl = (n: number) => n.toLocaleString("de-DE");
  const wurfListe = (titel: string, icon: string, zeilen: WurfZeile[], wert: (z: WurfZeile) => string, info?: (z: WurfZeile) => string, leer?: string): Liste => ({
    titel,
    icon,
    zeilen: zeilen.map((z) => ({ key: z.teamId, teamId: z.teamId, wert: wert(z), info: info?.(z) })),
    leer,
  });
  // Diese Listen gibt es nur, wenn am Scoreboard gezählt wurde
  const vomScoreboard: Liste[] = b.first9.length
    ? [
        wurfListe("First 9 Average", "🚀", b.first9, (z) =>
          z.wert.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
        ),
        wurfListe(
          "Checkout-Quote",
          "📈",
          b.checkout,
          (z) => `${z.wert} %`,
          (z) => `${z.wuerfe.checkouts} von ${z.wuerfe.checkoutDarts}`,
          `Zählt ab ${QUOTE_AB} Darts auf ein Finish.`,
        ),
        wurfListe("Kürzestes Leg", "⚡", b.bestesLeg, (z) => `${z.wert} Darts`),
      ]
    : [];
  const listen: Liste[] = [
    {
      titel: "Bester Average",
      icon: "🎯",
      zeilen: b.average.map((z) => ({
        key: z.teamId,
        teamId: z.teamId,
        wert: z.average!.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
        info: `${z.spieleMitAverage} ${z.spieleMitAverage === 1 ? "Spiel" : "Spiele"}, bestes ${zahl(z.besterAverage!)}`,
      })),
    },
    {
      titel: LISTE_180,
      icon: "💯",
      zeilen: b.hundertachtzig.map((z) => ({ key: z.teamId, teamId: z.teamId, wert: String(z.hundertachtzig) })),
    },
    {
      titel: `High Finishes (ab ${HIGH_FINISH_AB})`,
      icon: "✅",
      zeilen: b.highFinishes.map((f, i) => ({ key: `${f.teamId}-${i}`, teamId: f.teamId, wert: String(f.wert) })),
      leer: b.highFinish.length
        ? `Noch kein Finish ab ${HIGH_FINISH_AB}. Höchstes bisher: ${b.highFinish[0].highFinish}.`
        : undefined,
    },
    ...vomScoreboard,
  ];
  // Am Bildschirm ist wenig Platz: Dort steht die Tabelle anstelle der 180er-Liste
  const mitTabelle = b.aufnahmen.length > 0;
  const leer = !b.average.length && !b.hundertachtzig.length && !b.highFinish.length;

  if (leer)
    return dunkel ? null : (
      <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
        Noch keine Statistiken. Im Spielplan bei einem Spiel auf „📊 Statistik“ tippen und Average,
        180er und höchstes Finish eintragen, oder am Scoreboard zählen. Alles ist freiwillig.
      </p>
    );

  return (
    <div className={`grid gap-4 ${dunkel ? "lg:grid-cols-3" : "md:grid-cols-3"}`}>
      {mitTabelle && !dunkel && <Aufnahmen turnier={turnier} zeilen={b.aufnahmen} zeigen={zeigen} />}
      {listen.map((l) => mitTabelle && dunkel && l.titel === LISTE_180 ? (
        <Aufnahmen key={l.titel} turnier={turnier} zeilen={b.aufnahmen.slice(0, max)} zeigen={zeigen} dunkel />
      ) : (
        <section key={l.titel} className={dunkel ? KARTE_DUNKEL : KARTE_HELL}>
          <h3 className={dunkel ? "mb-1 text-xl font-bold" : "mb-2 font-semibold"}>
            {!dunkel && `${l.icon} `}
            {l.titel}
          </h3>
          {l.zeilen.length === 0 ? (
            <p className={dunkel ? "text-lg text-sisal-matt" : "text-sm text-slate-400"}>{l.leer ?? "Noch nichts eingetragen."}</p>
          ) : (
            <ol className={dunkel ? "text-lg" : "space-y-1 text-sm"}>
              {l.zeilen.slice(0, max).map((z, i) => (
                <li key={z.key} className="flex items-baseline gap-2">
                  <span className={`w-5 tabular-nums ${i === 0 ? `font-bold ${dunkel ? "text-messing" : "text-amber-500"}` : dunkel ? "text-sisal-matt" : "text-slate-400"}`}>
                    {i + 1}.
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    <SpielerName
                      name={teamName(turnier, z.teamId) ?? ""}
                      zeigen={() => zeigen(z.teamId)}
                      dunkel={dunkel}
                    />
                    {z.info && !dunkel && <span className="ml-1 text-xs text-slate-400">({z.info})</span>}
                  </span>
                  <span className="font-semibold tabular-nums">{z.wert}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      ))}
      {dialog}
    </div>
  );
}

/** 60er, 100er, 140er und 180er je Spieler, sortiert nach den höchsten Aufnahmen. */
function Aufnahmen({
  turnier,
  zeilen,
  zeigen,
  dunkel = false,
}: {
  turnier: Turnier;
  zeilen: AufnahmenZeile[];
  zeigen: (teamId: string) => void;
  dunkel?: boolean;
}) {
  const matt = dunkel ? "text-sisal-matt" : "text-slate-400";
  const zelle = "w-11 py-0.5 text-right tabular-nums sm:w-14";
  return (
    <section className={dunkel ? KARTE_DUNKEL : `${KARTE_HELL} col-span-full`}>
      <h3 className={dunkel ? "mb-1 text-xl font-bold" : "font-semibold"}>{!dunkel && "🔥 "}Hohe Aufnahmen</h3>
      {!dunkel && (
        <p className="mb-2 text-xs text-slate-500">
          60+ heißt 60 bis 99 Punkte mit drei Darts, 100+ heißt 100 bis 139, 140+ heißt 140 bis 179. Gezählt wird am
          Scoreboard.
        </p>
      )}
      <table className={`w-full table-fixed ${dunkel ? "text-lg" : "text-sm"}`}>
        <thead className={matt}>
          <tr>
            <th className="text-left font-normal">Spieler</th>
            {["60+", "100+", "140+", "180"].map((s) => (
              <th key={s} className={`${zelle} font-normal`}>
                {s}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {zeilen.map((z) => (
            <tr key={z.teamId} className={dunkel ? "" : "border-t border-slate-100"}>
              <td className="truncate pr-2">
                <SpielerName name={teamName(turnier, z.teamId) ?? ""} zeigen={() => zeigen(z.teamId)} dunkel={dunkel} />
              </td>
              {[z.ab60, z.ab100, z.ab140, z.hundertachtzig].map((n, i) => (
                <td key={i} className={`${zelle} ${n ? "font-semibold" : matt}`}>
                  {n ?? "–"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
