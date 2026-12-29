import { anzeigeName, hatErgebnis, siegerSeite, turnierSieger, teamName } from "@/lib/turnier/auswertung";
import { platzierungsSpiele } from "@/lib/turnier/platzierung";
import type { Spiel, Turnier } from "@/lib/turnier/types";
import { uhrzeit } from "@/lib/format";

/** Turnierbaum: eine Spalte pro K.-o.-Runde, Spiel um Platz 3 und Platzierungsspiele darunter. */
export function KoBaum({ turnier }: { turnier: Turnier }) {
  const ko = turnier.spiele.filter((sp) => sp.phase === "ko" && sp.platz === undefined);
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
  const platzierung = platzierungsSpiele(turnier);
  const sieger = teamName(turnier, turnierSieger(turnier));

  return (
    <div className="space-y-4">
      {sieger && (
        <div
          className="rounded-xl p-4 text-center text-lg font-bold bg-amber-100 text-amber-900"
        >
          🏆 Turniersieger: {sieger}
        </div>
      )}
      <div className="overflow-x-auto pb-2">
        <div className="flex min-w-max gap-6">
          {hauptrunden.map((runde) => (
            <div key={runde[0].id} className="flex w-56 flex-col">
              <h3 className="mb-2 text-sm font-semibold text-slate-600">
                {runde[0].rundenName}
              </h3>
              <div className="flex flex-1 flex-col justify-around gap-3">
                {runde.map((sp) => (
                  <SpielBox key={sp.id} turnier={turnier} spiel={sp} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      {platz3 && (
        <div className="w-56">
          <h3 className="mb-2 text-sm font-semibold text-slate-600">
            Spiel um Platz 3
          </h3>
          <SpielBox turnier={turnier} spiel={platz3} />
        </div>
      )}
      {platzierung.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">Platzierungsspiele</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {platzierung.map((sp) => (
              <div key={sp.id} className="min-w-0">
                <h3 className="mb-2 text-sm font-semibold text-slate-600">{sp.rundenName}</h3>
                <SpielBox turnier={turnier} spiel={sp} />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function SpielBox({ turnier, spiel }: { turnier: Turnier; spiel: Spiel }) {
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
      className="overflow-hidden rounded-lg border text-sm border-slate-200 bg-white shadow-sm"
    >
      {zeile("heim")}
      <div className="border-t border-slate-100" />
      {zeile("gast")}
      <div className="px-3 pb-1 text-[11px] text-slate-400">
        {uhrzeit(spiel.beginn)} · {turnier.einstellungen.felder[spiel.feld]}
      </div>
    </div>
  );
}
