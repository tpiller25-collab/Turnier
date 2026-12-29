"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { boardZugang, geraetId, ladeBoardSpiel, merkeBoardSpiel, merkeFeld } from "@/lib/board";
import { fehlerText } from "@/lib/fehler";
import { uhrzeit } from "@/lib/format";
import { speicher } from "@/lib/speicher";
import { anzeigeName, hatErgebnis, loeseAuf, spielBereit, spielTitel } from "@/lib/turnier/auswertung";
import { modusFuerSpiel, modusKurz } from "@/lib/turnier/darts";
import { liveStand, liveText, type BoardSpiel, type Seite } from "@/lib/turnier/scoreboard";
import type { Spiel, Turnier } from "@/lib/turnier/types";
import { useTurnier } from "@/lib/useTurnier";
import { CheckIn } from "./CheckIn";
import { Zaehler } from "./Zaehler";

/** Scoreboard: läuft auf dem Gerät am Board, bildschirmfüllend. */
export function BoardAnsicht({ id }: { id: string }) {
  const { turnier, status, darfBearbeiten, fehler, neuLaden } = useTurnier(id);
  useBildschirmAn();

  const text = "grid h-full place-items-center p-8 text-center text-xl text-[#98989d]";
  return (
    <div className="fixed inset-0 z-50 touch-manipulation select-none overflow-hidden bg-black font-sans text-white antialiased">
      {!turnier ? (
        <p className={text}>
          {status === "laedt" ? "Lädt …" : status === "fehler" ? fehler : "Dieses Turnier gibt es nicht (mehr)."}
        </p>
      ) : turnier.sportart !== "darts" ? (
        <p className={text}>Das Scoreboard gibt es nur für Darts.</p>
      ) : (
        <Inhalt turnier={turnier} darfBearbeiten={darfBearbeiten} neuLaden={neuLaden} />
      )}
    </div>
  );
}

/** Verhindert, dass das Display während des Spiels ausgeht. */
function useBildschirmAn() {
  useEffect(() => {
    let sperre: WakeLockSentinel | null = null;
    let aktiv = true;
    const holen = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const s = await navigator.wakeLock?.request("screen");
        if (aktiv) sperre = s ?? null;
        else s?.release();
      } catch {
        // z. B. im Stromsparmodus nicht erlaubt
      }
    };
    holen();
    document.addEventListener("visibilitychange", holen);
    return () => {
      aktiv = false;
      document.removeEventListener("visibilitychange", holen);
      sperre?.release();
    };
  }, []);
}

/** Das auf diesem Gerät begonnene Spiel, sofern die Paarung noch dieselbe ist. */
function gemerktesSpiel(t: Turnier, sp: Spiel): BoardSpiel | null {
  const b = ladeBoardSpiel(t.id, sp.id);
  return b && b.heimId === loeseAuf(t, sp.heim) && b.gastId === loeseAuf(t, sp.gast) ? b : null;
}

function Inhalt({
  turnier,
  darfBearbeiten,
  neuLaden,
}: {
  turnier: Turnier;
  darfBearbeiten: boolean;
  neuLaden: () => Promise<void>;
}) {
  const [zugang] = useState(() => boardZugang(turnier.id));
  const [geraet] = useState(geraetId);
  const felder = turnier.einstellungen.felder;
  const [feld, setFeld] = useState(() => (zugang.feld !== null && zugang.feld < felder.length ? zugang.feld : 0));
  const [offenesSpiel, setOffenesSpiel] = useState<string | null>(null);
  const [laufend, setLaufend] = useState<BoardSpiel | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);

  const spiel = turnier.spiele.find((sp) => sp.id === offenesSpiel);
  const schreiben = (spielId: string, daten: Parameters<ReturnType<typeof speicher>["boardSchreiben"]>[3]) =>
    speicher().boardSchreiben(turnier.id, zugang.code, spielId, daten);

  const zurueck = () => {
    setOffenesSpiel(null);
    setLaufend(null);
    setFehler(null);
    neuLaden().catch(() => {});
  };

  if (spiel && laufend)
    return (
      <Zaehler
        key={spiel.id}
        turnier={turnier}
        spiel={spiel}
        anfang={laufend}
        geraet={geraet}
        // Immer mit Board: Wer an einem anderen Board weiterspielt, nimmt das Spiel dorthin mit
        schreiben={(daten) => schreiben(spiel.id, daten.live ? { ...daten, feld } : daten)}
        zurueck={zurueck}
      />
    );

  if (spiel && spielBereit(turnier, spiel) && !hatErgebnis(spiel)) {
    const starten = (starter: Seite) => {
      const neu: BoardSpiel = {
        heimId: loeseAuf(turnier, spiel.heim)!,
        gastId: loeseAuf(turnier, spiel.gast)!,
        modus: modusFuerSpiel(turnier, spiel)!,
        starter,
        nurSingle: true,
        darts: [],
      };
      merkeBoardSpiel(turnier.id, spiel.id, neu);
      setLaufend(neu);
      // Das Spiel kann auch an einem anderen Board stattfinden als geplant
      schreiben(spiel.id, { live: liveStand(neu, geraet), feld }).catch(() => {});
    };
    return (
      <CheckIn
        titel={`${felder[feld]} · ${spielTitel(turnier, spiel)}`}
        modus={modusKurz(modusFuerSpiel(turnier, spiel)!)}
        heim={anzeigeName(turnier, spiel.heim).name}
        gast={anzeigeName(turnier, spiel.gast).name}
        woanders={!!spiel.live && spiel.live.geraet !== geraet}
        starten={starten}
        zurueck={zurueck}
      />
    );
  }

  const oeffnen = (sp: Spiel) => {
    setFehler(null);
    setLaufend(gemerktesSpiel(turnier, sp));
    setOffenesSpiel(sp.id);
  };
  const verwerfen = async (sp: Spiel) => {
    try {
      await schreiben(sp.id, { live: null });
      merkeBoardSpiel(turnier.id, sp.id, null);
      await neuLaden();
    } catch (e) {
      setFehler(fehlerText(e));
    }
  };

  const offen = turnier.spiele
    .filter((sp) => !hatErgebnis(sp) && spielBereit(turnier, sp))
    .sort((a, b) => a.beginn.localeCompare(b.beginn) || a.feld - b.feld);
  const hier = offen.filter((sp) => sp.feld === feld);
  const woanders = offen.filter((sp) => sp.feld !== feld);
  const darf = darfBearbeiten || zugang.code !== null;

  const karte = (sp: Spiel, gross: boolean) => {
    const lokal = gemerktesSpiel(turnier, sp);
    const modus = modusFuerSpiel(turnier, sp);
    return (
      <li key={sp.id} className="overflow-hidden rounded-3xl bg-[#1c1c1e]">
        <button onClick={() => oeffnen(sp)} className="block w-full px-5 py-4 text-left active:bg-[#2c2c2e]">
          <span className="flex flex-wrap justify-between gap-x-4 text-sm text-[#98989d]">
            <span>
              {spielTitel(turnier, sp)} · {uhrzeit(sp.beginn)} Uhr{!gross && ` · ${felder[sp.feld]}`}
            </span>
            {sp.live ? (
              <span className="font-semibold text-[#30d158]">läuft {liveText(sp.live)}</span>
            ) : (
              modus && <span>{modusKurz(modus)}</span>
            )}
          </span>
          <span className={`mt-1 block font-semibold tracking-tight wrap-anywhere ${gross ? "text-3xl" : "text-xl"}`}>
            {anzeigeName(turnier, sp.heim).name} <span className="font-normal text-[#98989d]">gegen</span>{" "}
            {anzeigeName(turnier, sp.gast).name}
          </span>
          {(gross || lokal) && (
            <span className="mt-3 inline-block rounded-full bg-[#0a84ff] px-5 py-2 font-semibold">
              {lokal ? "Weiterspielen" : "Einchecken"}
            </span>
          )}
        </button>
        {lokal && <Verwerfen ausfuehren={() => verwerfen(sp)} />}
      </li>
    );
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl space-y-6 px-4 py-6">
        <header className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h1 className="min-w-0 truncate text-lg font-semibold text-[#98989d]">{turnier.name}</h1>
            <Link href={`/turnier/${turnier.id}/live`} className="shrink-0 text-[#409cff]">
              Live-Ansicht
            </Link>
          </div>
          <div className="flex rounded-2xl bg-[#1c1c1e] p-1" role="group" aria-label="Board wählen">
            {felder.map((name, i) => (
              <button
                key={i}
                aria-pressed={i === feld}
                onClick={() => {
                  setFeld(i);
                  merkeFeld(turnier.id, i);
                }}
                className={`min-w-0 flex-1 truncate rounded-xl px-2 py-3 font-semibold ${i === feld ? "bg-[#636366]" : "text-[#98989d]"}`}
              >
                {name}
              </button>
            ))}
          </div>
        </header>

        {!darf && (
          <p className="rounded-2xl bg-[#3a2a00] p-4 text-[#ffd60a]">
            Dieses Gerät darf noch nichts eintragen. Bitte den QR-Code vom Board scannen.
          </p>
        )}
        {fehler && <p className="rounded-2xl bg-[#3b1210] p-4 text-[#ff9f97]">{fehler}</p>}

        {darf && (
          <>
            {hier.length > 0 ? (
              <ul className="space-y-3">{hier.map((sp, i) => karte(sp, i === 0))}</ul>
            ) : (
              <p className="py-10 text-center text-xl text-[#98989d]">
                Gerade kein Spiel an {felder[feld]}. Nach der nächsten Auslosung erscheint es hier von selbst.
              </p>
            )}
            {woanders.length > 0 && (
              <section>
                <h2 className="mb-2 px-1 font-semibold text-[#98989d]">An den anderen Boards geplant</h2>
                <ul className="space-y-3">{woanders.map((sp) => karte(sp, false))}</ul>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Verwerfen({ ausfuehren }: { ausfuehren: () => void }) {
  const [frage, setFrage] = useState(false);
  return (
    <div className="flex gap-6 border-t border-[#38383a] px-5 text-[#ff6961]">
      {frage ? (
        <>
          <button className="py-3 font-semibold" onClick={ausfuehren}>
            Wirklich alle Würfe löschen
          </button>
          <button className="py-3 text-[#98989d]" onClick={() => setFrage(false)}>
            Abbrechen
          </button>
        </>
      ) : (
        <button className="py-3" onClick={() => setFrage(true)}>
          Spiel verwerfen
        </button>
      )}
    </div>
  );
}
