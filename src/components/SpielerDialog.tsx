"use client";

import { useEffect, useState } from "react";
import type { Turnier } from "@/lib/turnier/types";
import { SpielerKarte } from "./SpielerAnalyseAnsicht";

/**
 * Öffnet die Spielerkarte als Fenster über der Seite.
 * Liefert eine Funktion zum Öffnen und das Fenster selbst (zum Einbinden ins JSX).
 */
export function useSpielerDialog(turnier: Turnier) {
  const [teamId, setTeamId] = useState<string | null>(null);
  const dialog = teamId ? (
    <SpielerDialog turnier={turnier} teamId={teamId} schliessen={() => setTeamId(null)} />
  ) : null;
  return { zeigen: setTeamId, dialog };
}

function SpielerDialog({
  turnier,
  teamId,
  schliessen,
}: {
  turnier: Turnier;
  teamId: string;
  schliessen: () => void;
}) {
  useEffect(() => {
    const taste = (e: KeyboardEvent) => e.key === "Escape" && schliessen();
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [schliessen]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-slate-950/60 p-3 sm:p-8"
      onClick={schliessen}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Spieler"
        className="relative w-full max-w-3xl rounded-2xl bg-white font-sans font-normal p-5 text-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={schliessen}
          aria-label="Schließen"
          className="absolute right-3 top-3 rounded-full px-2.5 py-1 text-xl leading-none text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          ×
        </button>
        <SpielerKarte turnier={turnier} teamId={teamId} />
      </div>
    </div>
  );
}

/** Spielername als Knopf, der die Spielerkarte öffnet. */
export function SpielerName({
  name,
  zeigen,
  dunkel = false,
}: {
  name: string;
  zeigen: () => void;
  dunkel?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={zeigen}
      className={`max-w-full truncate text-left underline decoration-dotted underline-offset-4 ${
        dunkel ? "decoration-sisal-matt/60 hover:text-white" : "decoration-slate-300 hover:text-emerald-700"
      }`}
      title={`${name}: Turnierverlauf und Statistik`}
    >
      {name}
    </button>
  );
}
