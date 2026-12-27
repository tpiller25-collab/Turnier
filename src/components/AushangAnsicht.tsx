"use client";

import { startPunkteText } from "@/lib/turnier/darts";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { useTurnier } from "@/lib/useTurnier";
import { speicher } from "@/lib/speicher";
import { SPORTARTEN } from "@/lib/turnier/sportarten";
import { datum } from "@/lib/format";

/** A4-Blatt mit QR-Code zum Aufhängen. Der Code führt direkt in die Live-Ansicht. */
export function AushangAnsicht({ id }: { id: string }) {
  const { turnier, status, fehler } = useTurnier(id);

  if (status === "laedt") return <p className="text-slate-500">Lädt …</p>;
  if (status === "fehler") return <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{fehler}</p>;
  if (!turnier) return <p className="text-slate-500">Dieses Turnier gibt es nicht (mehr).</p>;

  const regeln = SPORTARTEN[turnier.sportart];
  const adresse = `${window.location.origin}/turnier/${turnier.id}/live`;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <style>{"@page { size: A4 portrait; margin: 15mm; }"}</style>

      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/turnier/${turnier.id}`} className="text-sm text-emerald-700 hover:underline">
          ← Zum Turnier
        </Link>
        <button
          onClick={() => window.print()}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          🖨️ Drucken
        </button>
      </div>

      {speicher().art === "lokal" && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 print:hidden">
          Dieses Turnier ist nur in diesem Browser gespeichert. Auf anderen Handys zeigt der QR-Code es nicht an.
        </p>
      )}

      <article className="flex flex-col items-center gap-8 rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center sm:px-12 print:min-h-[250mm] print:justify-center print:border-0 print:p-0">
        <div className="max-w-full">
          <p className="text-slate-500 print:text-lg">
            {regeln.emoji} {regeln.name}
            {startPunkteText(turnier) && ` · ${startPunkteText(turnier)}`} · {datum(turnier.einstellungen.start)}
          </p>
          <h1 className="mt-2 text-2xl font-bold text-balance hyphens-auto wrap-anywhere sm:text-4xl print:text-5xl">{turnier.name}</h1>
        </div>
        <QRCodeSVG
          value={adresse}
          level="M"
          marginSize={4}
          title={`QR-Code zum Turnier ${turnier.name}`}
          className="h-auto w-full max-w-80 print:w-[120mm] print:max-w-none"
        />
        <div>
          <p className="text-2xl font-bold print:text-4xl">Scannen und live dabei sein</p>
          <p className="mt-2 text-balance text-slate-600 print:text-xl">
            Spielplan und Ergebnisse direkt aufs Handy. Ohne App, ohne Anmeldung.
          </p>
        </div>
        <p className="text-xs text-slate-500 wrap-anywhere">{adresse}</p>
      </article>
    </div>
  );
}
