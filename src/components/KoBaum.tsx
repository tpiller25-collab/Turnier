import { anzeigeName, hatErgebnis, siegerSeite, turnierSieger, teamName } from "@/lib/turnier/auswertung";
import type { Spiel, Turnier } from "@/lib/turnier/types";
import { uhrzeit } from "@/lib/format";

/** Turnierbaum: eine Spalte pro K.-o.-Runde, Spiel um Platz 3 darunter. */
export function KoBaum({ turnier, dunkel = false }: { turnier: Turnier; dunkel?: boolean }) {
  const ko = turnier.spiele.filter((sp) => sp.phase === "ko");
  if (!ko.length) return null;
  const hauptrunden = [...new Set(ko.map((sp) => sp.runde))]
    .sort((a, b) => a - b)
    .map((r) =>
      ko
        .filter((sp) => sp.runde === r && sp.rundenName !== "Spiel um Platz 3")
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0)),
    )
    .filter((r) => r.length);
  const platz3 = ko.find((sp) => sp.rundenName === "Spiel um Platz 3");
  const sieger = teamName(turnier, turnierSieger(turnier));

  return (
    <div className="space-y-4">
      {sieger && (
        <div
          className={`rounded-xl p-4 text-center text-lg font-bold ${
            dunkel ? "bg-amber-500/20 text-amber-300" : "bg-amber-100 text-amber-900"
          }`}
        >
          🏆 Turniersieger: {sieger}
        </div>
      )}
      <div className="overflow-x-auto pb-2">
        <div className="flex min-w-max gap-6">
          {hauptrunden.map((runde) => (
            <div key={runde[0].id} className="flex w-56 flex-col">
              <h3 className={`mb-2 text-sm font-semibold ${dunkel ? "text-slate-300" : "text-slate-600"}`}>
                {runde[0].rundenName}
              </h3>
              <div className="flex flex-1 flex-col justify-around gap-3">
                {runde.map((sp) => (
                  <SpielBox key={sp.id} turnier={turnier} spiel={sp} dunkel={dunkel} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      {platz3 && (
        <div className="w-56">
          <h3 className={`mb-2 text-sm font-semibold ${dunkel ? "text-slate-300" : "text-slate-600"}`}>
            Spiel um Platz 3
          </h3>
          <SpielBox turnier={turnier} spiel={platz3} dunkel={dunkel} />
        </div>
      )}
    </div>
  );
}

function SpielBox({ turnier, spiel, dunkel }: { turnier: Turnier; spiel: Spiel; dunkel: boolean }) {
  const sieger = siegerSeite(spiel);
  const zeile = (seite: "heim" | "gast") => {
    const n = anzeigeName(turnier, spiel[seite]);
    const tore = seite === "heim" ? spiel.toreHeim : spiel.toreGast;
    const ent = seite === "heim" ? spiel.entscheidungHeim : spiel.entscheidungGast;
    return (
      <div
        className={`flex items-center justify-between gap-2 px-3 py-1.5 ${
          sieger === seite ? "font-semibold" : ""
        } ${sieger && sieger !== seite ? "opacity-60" : ""}`}
      >
        <span className={`truncate ${n.fest ? "" : "italic opacity-60"}`} title={n.name}>
          {n.name}
        </span>
        <span className="tabular-nums">
          {hatErgebnis(spiel) ? tore : ""}
          {ent != null && <sup className="ml-0.5 text-[10px]">({ent})</sup>}
        </span>
      </div>
    );
  };
  return (
    <div
      className={`overflow-hidden rounded-lg border text-sm ${
        dunkel ? "border-slate-600 bg-slate-800" : "border-slate-200 bg-white shadow-sm"
      }`}
    >
      {zeile("heim")}
      <div className={`border-t ${dunkel ? "border-slate-700" : "border-slate-100"}`} />
      {zeile("gast")}
      <div className={`px-3 pb-1 text-[11px] ${dunkel ? "text-slate-400" : "text-slate-400"}`}>
        {uhrzeit(spiel.beginn)} · {turnier.einstellungen.felder[spiel.feld]}
      </div>
    </div>
  );
}
