/** Statische Mini-Ansichten der App für die Landingpage. */

const TABELLE = [
  { name: "FC Sonnenberg", sp: 3, tore: "7:2", pkt: 7 },
  { name: "SG Lindenau", sp: 3, tore: "5:3", pkt: 6 },
  { name: "SV Talblick", sp: 3, tore: "4:4", pkt: 4 },
  { name: "TuS Waldkirch", sp: 3, tore: "1:8", pkt: 0 },
];

export function AppVorschau() {
  return (
    <div className="relative">
      <div className="absolute -inset-6 rounded-[2rem] bg-gradient-to-tr from-emerald-500/30 via-teal-400/10 to-sky-500/30 blur-2xl" />
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-slate-900/90 shadow-2xl shadow-emerald-950/50 ring-1 ring-white/5">
        <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-red-400/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
          <span className="ml-3 text-xs text-slate-400">Sommercup 2027 · Live</span>
        </div>
        <div className="space-y-4 p-4">
          <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-3">
            <div className="mb-1 flex items-center justify-between text-[11px] text-amber-300">
              <span className="flex items-center gap-1.5 font-semibold uppercase tracking-wider">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-400" />
                </span>
                Läuft · Feld 1
              </span>
              <span>Halbfinale</span>
            </div>
            <div className="flex items-center gap-3 text-white">
              <span className="flex-1 truncate text-right font-medium">FC Sonnenberg</span>
              <span className="rounded-md bg-slate-950/60 px-2.5 py-1 text-xl font-bold tabular-nums">
                2:1
              </span>
              <span className="flex-1 truncate font-medium">Rot-Weiß Kirchdorf</span>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-white/10">
            <div className="bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200">Gruppe A</div>
            <table className="w-full text-xs tabular-nums text-slate-300">
              <tbody>
                {TABELLE.map((z, i) => (
                  <tr key={z.name} className={`border-t border-white/5 ${i < 2 ? "bg-emerald-500/10" : ""}`}>
                    <td className="w-6 py-1.5 pl-3 text-slate-500">{i + 1}.</td>
                    <td className="py-1.5 font-medium text-slate-100">{z.name}</td>
                    <td className="px-2 text-center">{z.sp}</td>
                    <td className="px-2 text-center">{z.tore}</td>
                    <td className="px-3 text-right font-bold text-white">{z.pkt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            {[
              ["11:30", "Feld 2", "SG Lindenau", "TSV Eichenhain"],
              ["11:45", "Feld 1", "Verlierer HF 1", "Verlierer HF 2"],
            ].map(([zeit, feld, a, b]) => (
              <div key={zeit} className="rounded-lg border border-white/10 bg-white/5 p-2 text-slate-300">
                <div className="mb-1 text-slate-500">
                  {zeit} · {feld}
                </div>
                <div className="truncate">{a}</div>
                <div className="truncate">{b}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const BAUM = {
  halbfinale: [
    ["FC Sonnenberg", 2, "Rot-Weiß Kirchdorf", 1],
    ["SG Lindenau", 1, "TSV Eichenhain", 3],
  ] as const,
  finale: ["FC Sonnenberg", 2, "TSV Eichenhain", 2] as const,
};

function BaumSpiel({ spiel }: { spiel: readonly [string, number, string, number] }) {
  const [a, ta, b, tb] = spiel;
  const zeile = (name: string, tore: number, sieg: boolean) => (
    <div className={`flex items-center justify-between gap-3 px-3 py-2 ${sieg ? "text-white" : "text-slate-500"}`}>
      <span className={`truncate ${sieg ? "font-semibold" : ""}`}>{name}</span>
      <span className="tabular-nums">{tore}</span>
    </div>
  );
  return (
    <div className="w-36 overflow-hidden rounded-lg sm:w-52 border border-white/10 bg-slate-800/80 text-sm shadow-lg">
      {zeile(a, ta, ta >= tb)}
      <div className="border-t border-white/5" />
      {zeile(b, tb, tb > ta)}
    </div>
  );
}

export function BaumVorschau() {
  return (
    <div className="flex items-center gap-3 overflow-x-auto pb-2 sm:gap-6">
      <div className="flex flex-col gap-6">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Halbfinale</div>
        {BAUM.halbfinale.map((sp) => (
          <BaumSpiel key={sp[0]} spiel={sp} />
        ))}
      </div>
      <div className="flex flex-col items-center gap-2 self-stretch py-10">
        <div className="w-6 flex-1 rounded-r-lg border-y border-r border-white/20" />
      </div>
      <div className="flex flex-col gap-3">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Finale</div>
        <BaumSpiel spiel={BAUM.finale} />
        <div className="text-center text-[11px] text-slate-400">Elfmeterschießen 5:4</div>
      </div>
      <div className="ml-2 hidden flex-col items-center gap-2 sm:flex">
        <div className="text-5xl drop-shadow-[0_0_20px_rgba(251,191,36,0.5)]">🏆</div>
        <div className="text-sm font-semibold text-amber-300">FC Sonnenberg</div>
      </div>
    </div>
  );
}
