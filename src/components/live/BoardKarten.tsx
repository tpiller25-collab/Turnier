import { anzeigeName, hatErgebnis, spielTitel } from "@/lib/turnier/auswertung";
import type { Spiel, Turnier } from "@/lib/turnier/types";
import { uhrzeit } from "@/lib/format";
import { laeuftGerade } from "./Baum";

/** Pro Board (Feld) das laufende oder nächste Spiel groß, darunter das danach. */
export function BoardKarten({ turnier, jetzt }: { turnier: Turnier; jetzt: number }) {
  const offen = turnier.spiele
    .filter((sp) => !hatErgebnis(sp))
    // Was gerade am Scoreboard gezählt wird, steht vorn
    .sort((a, b) => Number(!!b.live) - Number(!!a.live) || a.beginn.localeCompare(b.beginn) || a.feld - b.feld);
  const boards = turnier.einstellungen.felder
    .map((name, feld) => ({ name, spiele: offen.filter((sp) => sp.feld === feld) }))
    .filter((b) => b.spiele.length);
  if (!boards.length) return null;

  const kurz = (sp: Spiel) => {
    const heim = anzeigeName(turnier, sp.heim);
    const gast = anzeigeName(turnier, sp.gast);
    return heim.fest || gast.fest ? `${heim.name} – ${gast.name}` : spielTitel(turnier, sp);
  };

  return (
    <section className="grid grid-cols-1 gap-3 md:grid-cols-[repeat(auto-fit,minmax(20rem,1fr))]">
      {boards.map(({ name, spiele: [sp, danach] }) => {
        const laeuft = laeuftGerade(turnier, sp, jetzt);
        const heim = anzeigeName(turnier, sp.heim);
        const gast = anzeigeName(turnier, sp.gast);
        const spieler = (n: { name: string; fest: boolean }, stand?: number, legs?: number) => (
          <div className="flex items-baseline justify-between gap-3 text-2xl font-bold leading-7 sm:text-3xl sm:leading-8">
            <span className={`min-w-0 truncate ${n.fest ? "" : "font-medium text-sisal-matt"}`}>{n.name}</span>
            {stand !== undefined && (
              <span className="shrink-0 tabular-nums">
                {stand}
                {legs !== undefined && <span className="ml-2 text-xl font-medium text-sisal-matt">{legs}</span>}
              </span>
            )}
          </div>
        );
        return (
          <article
            key={name}
            className={`flex flex-col rounded-lg bg-tafel px-4 py-3 ring-1 ${laeuft ? "ring-2 ring-signal" : "ring-tafel-hell"}`}
          >
            <div className="mb-1 flex items-baseline justify-between gap-3 text-lg font-semibold">
              <span>{name}</span>
              {laeuft ? (
                <span className="flex items-center gap-2 text-signal">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-signal" />
                  {spielTitel(turnier, sp)} läuft
                </span>
              ) : (
                <span className="font-medium tabular-nums text-sisal-matt">
                  {spielTitel(turnier, sp)}, {uhrzeit(sp.beginn)} Uhr
                </span>
              )}
            </div>
            {heim.fest || gast.fest ? (
              <>
                {spieler(heim, sp.live?.heim, sp.live?.legsHeim)}
                {spieler(gast, sp.live?.gast, sp.live?.legsGast)}
              </>
            ) : (
              <div className="py-3 text-2xl font-medium text-sisal-matt">Gegner stehen noch nicht fest</div>
            )}
            {danach && <div className="mt-1 truncate text-base text-sisal-matt">Danach: {kurz(danach)}</div>}
          </article>
        );
      })}
    </section>
  );
}
