"use client";

import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { boardAdresse } from "@/lib/board";
import { fehlerText } from "@/lib/fehler";
import { speicher } from "@/lib/speicher";
import { useTurnier } from "@/lib/useTurnier";

/** Für den Ersteller: pro Board ein QR-Code, der ein Gerät als Scoreboard freischaltet. */
export function BoardsAnsicht({ id }: { id: string }) {
  const { turnier, status, darfBearbeiten } = useTurnier(id);
  const [code, setCode] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    if (!darfBearbeiten) return;
    speicher()
      .boardCode(id)
      .then(setCode)
      .catch((e: unknown) => setFehler(fehlerText(e)));
  }, [id, darfBearbeiten]);

  if (status === "laedt") return <p className="text-slate-500">Lädt …</p>;
  if (!turnier) return <p className="text-slate-500">Dieses Turnier gibt es nicht (mehr).</p>;
  if (!darfBearbeiten)
    return <p className="text-slate-500">Die QR-Codes für die Boards sieht nur, wer das Turnier angelegt hat.</p>;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <style>{"@page { size: A4 portrait; margin: 15mm; }"}</style>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/turnier/${id}`} className="text-sm text-emerald-700 hover:underline">
          ← Zum Turnier
        </Link>
        {code && (
          <button
            onClick={() => window.print()}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            🖨️ Drucken
          </button>
        )}
      </div>
      <div className="print:hidden">
        <h1 className="text-2xl font-bold">Scoreboard</h1>
        <p className="mt-1 max-w-2xl text-slate-600">
          Pro Board ein Tablet oder Handy: QR-Code scannen, Spiel antippen, Darts eintippen. Ergebnis und Statistik
          landen automatisch im Turnier.
        </p>
      </div>
      {fehler && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 print:hidden">
          {fehler} Bis dahin geht das Scoreboard nur auf Geräten, auf denen du angemeldet bist.
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 print:block">
        {turnier.einstellungen.felder.map((name, feld) => (
          <article
            key={feld}
            className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white p-6 text-center print:min-h-[250mm] print:break-after-page print:justify-center print:gap-10 print:border-0 print:last:break-after-auto"
          >
            <h2 className="text-xl font-bold wrap-anywhere print:text-6xl">{name}</h2>
            {code && (
              <>
                <QRCodeSVG
                  value={boardAdresse(id, feld, code)}
                  level="M"
                  marginSize={4}
                  title={`QR-Code Scoreboard ${name}`}
                  className="h-auto w-full max-w-56 print:w-[120mm] print:max-w-none"
                />
                <p className="hidden text-3xl font-semibold print:block">Scannen, einchecken, Darts eintippen</p>
              </>
            )}
            <Link
              href={`/turnier/${id}/board#b=${feld + 1}`}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 print:hidden"
            >
              Auf diesem Gerät öffnen
            </Link>
          </article>
        ))}
      </div>
      {code && (
        <p className="text-sm text-slate-500 print:hidden">
          Wer den Code hat, kann Spielstände eintragen, aber keine fertigen Ergebnisse ändern. Das kannst nur du.
        </p>
      )}
    </div>
  );
}
