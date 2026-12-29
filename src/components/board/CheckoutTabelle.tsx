"use client";

import { useEffect, useRef } from "react";
import { checkoutTabelle } from "@/lib/turnier/checkout";
import { dartText, type BoardSpiel } from "@/lib/turnier/scoreboard";

/** Alle Checkouts zum Nachschlagen. Springt zum aktuellen Rest und hebt ihn hervor. */
export function CheckoutTabelle({
  regeln,
  rest,
  schliessen,
}: {
  regeln: Pick<BoardSpiel, "modus" | "nurSingle">;
  rest: number;
  schliessen: () => void;
}) {
  const aktuell = useRef<HTMLLIElement>(null);
  useEffect(() => {
    aktuell.current?.scrollIntoView({ block: "center" });
    const taste = (e: KeyboardEvent) => e.key === "Escape" && schliessen();
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
    // Nur beim Öffnen springen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div role="dialog" aria-modal="true" aria-label="Checkout-Tabelle" className="absolute inset-0 z-10 flex flex-col bg-black">
      <header className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <h1 className="min-w-0 truncate text-xl font-semibold sm:text-2xl">
          Checkouts{" "}
          <span className="font-normal text-[#98989d]">{regeln.modus.out === "single" ? "Single Out" : "Double Out"}</span>
        </h1>
        <button autoFocus onClick={schliessen} className="shrink-0 rounded-full bg-[#0a84ff] px-5 py-2 text-lg font-semibold">
          Fertig
        </button>
      </header>
      <ul className="grid min-h-0 flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-1.5 overflow-y-auto px-3 pb-6 sm:gap-2 sm:px-6">
        {checkoutTabelle(regeln).map((z) => {
          const hier = z.rest === rest;
          return (
            <li
              key={z.rest}
              ref={hier ? aktuell : undefined}
              aria-current={hier || undefined}
              className={`flex items-baseline gap-3 rounded-xl px-3 py-2 tabular-nums ${hier ? "bg-white text-black" : "bg-[#1c1c1e]"}`}
            >
              <span className="w-9 shrink-0 text-right text-lg font-semibold">{z.rest}</span>
              <span className={`whitespace-nowrap ${hier ? "font-semibold" : "text-[#c7c7cc]"}`}>
                {z.weg.map(dartText).join(" ")}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
