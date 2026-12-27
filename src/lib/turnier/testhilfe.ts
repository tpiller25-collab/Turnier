import { hatErgebnis, spielBereit } from "./auswertung";
import { modusFuerSpiel } from "./darts";
import type { Turnier } from "./types";

/** Nur zum Ausprobieren: füllt alle offenen Spiele der aktuellen Runde mit Zufallsergebnissen. */
export function fuelleRundeZufaellig(t: Turnier): Turnier {
  const offen = t.spiele
    .filter((sp) => !hatErgebnis(sp) && spielBereit(t, sp))
    .sort((a, b) => a.beginn.localeCompare(b.beginn));
  const erstes = offen[0];
  if (!erstes) return t;
  for (const sp of offen.filter((x) => x.phase === erstes.phase && x.runde === erstes.runde)) {
    const sieg = modusFuerSpiel(t, sp)?.zumSieg ?? 2;
    const verlierer = Math.floor(Math.random() * sieg);
    const heimSiegt = Math.random() < 0.5;
    sp.toreHeim = heimSiegt ? sieg : verlierer;
    sp.toreGast = heimSiegt ? verlierer : sieg;
  }
  return t;
}
