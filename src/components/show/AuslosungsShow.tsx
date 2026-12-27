"use client";

import { Inter } from "next/font/google";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ablauf, aufDerScheibe, drehDauer, showDaten, type Phase, type Show, type ShowTeilnehmer } from "@/lib/turnier/auslosungsshow";
import type { Turnier } from "@/lib/turnier/types";
import { uhrzeit } from "@/lib/format";
import { Dart, Scheibe } from "./Scheibe";
import { merkeTon, tonFreigeben, tonGewuenscht, tonPaarung, tonTreffer } from "./ton";

const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-show" });

/**
 * Spielt die Auslosung, sobald sie auf irgendeinem Gerät gestartet wird. Wer die Seite erst danach
 * öffnet, sieht gleich die Paarungen. Ältere Startzeiten (z. B. von einem Gerät mit altem Stand)
 * lösen nichts aus.
 */
export function AuslosungsShow({ turnier }: { turnier: Turnier }) {
  const start = turnier.auslosung?.start ?? "";
  const [gesehen, setGesehen] = useState(start);
  if (!turnier.auslosung || start <= gesehen) return null;
  return <Buehne key={start} turnier={turnier} schliessen={() => setGesehen(start)} />;
}

function Buehne({ turnier, schliessen }: { turnier: Turnier; schliessen: () => void }) {
  // Einmal zu Beginn: Ergebnisse, die währenddessen eintreffen, ändern die laufende Show nicht
  const [show] = useState(() => showDaten(turnier, turnier.auslosung!.runde));
  return show && <Ablauf show={show} schliessen={schliessen} />;
}

/** Flugzeit des Darts in ms, wie show-dart in globals.css. */
const FLUG = 260;

const knopf =
  "rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-[#f5f5f7] backdrop-blur-xl transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white sm:text-base";

function Ablauf({ show, schliessen }: { show: Show; schliessen: () => void }) {
  const phasen = useMemo(() => ablauf(show), [show]);
  const [nr, setNr] = useState(0);
  const [pause, setPause] = useState(false);
  const [ton, setTon] = useState(tonGewuenscht);
  const rahmen = useRef<HTMLDivElement>(null);
  const zeiger = useRef<HTMLSpanElement>(null);
  const beginn = useRef({ nr: -1, zeit: 0 });
  const phase = phasen[nr];

  const weiter = useCallback(() => {
    if (nr + 1 < phasen.length) setNr(nr + 1);
    else schliessen();
  }, [nr, phasen.length, schliessen]);

  useEffect(() => {
    if (beginn.current.nr !== nr) beginn.current = { nr, zeit: performance.now() };
    if (pause) return;
    const rest = Math.max(0, phase.dauer - (performance.now() - beginn.current.zeit));
    const uhr = setTimeout(weiter, rest);
    return () => clearTimeout(uhr);
  }, [nr, pause, phase, weiter]);

  useEffect(() => {
    if (!ton) return;
    if (phase.art === "treffer") tonTreffer();
    if (phase.art === "paar" || phase.art === "freilos") tonPaarung();
    // Nur beim Wechsel der Phase, nicht beim Einschalten des Tons
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useEffect(() => rahmen.current?.focus(), []);
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.key === "Escape") schliessen();
      else if (e.key === "ArrowRight") weiter();
      else if (e.key === " " && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        setPause((p) => !p);
      }
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [schliessen, weiter]);

  const amZeiger = useCallback((name: string) => {
    if (zeiger.current) zeiger.current.textContent = name;
  }, []);

  const wurf = phase.art === "dreh" || phase.art === "treffer" ? phase : null;
  const gross = phase.art === "paar" || phase.art === "freilos" || phase.art === "ende";
  const felder = aufDerScheibe(show, phase);

  return (
    <div
      ref={rahmen}
      role="dialog"
      aria-modal
      aria-label={`Auslosung ${show.titel}`}
      tabIndex={-1}
      className={`${inter.variable} show fixed inset-0 z-[60] overflow-hidden bg-black text-[#f5f5f7] outline-none`}
    >
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(80rem_50rem_at_30%_0%,#26262a,transparent_70%)]" />

      {phase.art !== "ende" && (
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center gap-[4vh] px-6 pb-16 transition-[filter,opacity,transform] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] lg:flex-row lg:gap-[11vw] lg:px-[5vw] ${
            gross ? "scale-90 opacity-25 blur-2xl" : ""
          }`}
        >
          <div className="show-scheibe relative w-[min(76vw,44vh)] shrink-0 lg:w-[min(44vw,78vh)]">
            <Scheibe
              felder={felder.length ? felder : show.teilnehmer}
              ziel={wurf ? show.paarungen[wurf.paarung].seiten[wurf.seite].id : null}
              dauer={drehDauer(wurf?.seite ?? 0)}
              getroffen={phase.art === "treffer"}
              ton={ton}
              amZeiger={amZeiger}
            />
            {wurf && <Dart key={`${wurf.paarung}:${wurf.seite}`} verzoegerung={drehDauer(wurf.seite) - FLUG} steckt={phase.art === "treffer"} />}
          </div>
          <div className="w-full min-w-0 max-w-[34rem] text-center lg:flex-1 lg:text-left">
            {wurf ? <Wurf show={show} phase={wurf} zeiger={zeiger} /> : <Titel show={show} />}
          </div>
        </div>
      )}

      {phase.art === "paar" && <Paar key={phase.paarung} show={show} nr={phase.paarung} />}
      {phase.art === "freilos" && <Freilos show={show} />}
      {phase.art === "ende" && <Ende show={show} />}

      <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-linear-to-t from-black via-black/70 to-transparent p-4 pt-10 sm:justify-end sm:p-6 sm:pt-12">
        <button
          className={knopf}
          aria-pressed={ton}
          onClick={() => {
            if (!ton) tonFreigeben();
            merkeTon(!ton);
            setTon(!ton);
          }}
        >
          {ton ? "Ton aus" : "Ton an"}
        </button>
        {phase.art !== "ende" && (
          <button className={knopf} onClick={() => setPause(!pause)}>
            {pause ? "Fortsetzen" : "Pause"}
          </button>
        )}
        <button className={knopf} onClick={schliessen}>
          {phase.art === "ende" ? "Fertig" : "Überspringen"}
        </button>
      </div>
    </div>
  );
}

function Titel({ show }: { show: Show }) {
  const n = show.paarungen.length;
  return (
    <div className="show-text">
      <p className="text-xl font-medium text-[#a1a1a6] lg:text-[1.7vw]">{show.turnier}</p>
      <h2 className="mt-2 text-5xl font-semibold leading-[1.02] tracking-[-0.045em] lg:text-[5.4vw]">{show.titel}</h2>
      <p className="mt-4 text-xl font-medium leading-snug text-[#a1a1a6] lg:text-[1.7vw]">
        {show.hinweis}
        <br />
        {n} {n === 1 ? "Spiel" : "Spiele"}
        {show.freilose.length > 0 && `, ${show.freilose.length} ${show.freilose.length === 1 ? "Freilos" : "Freilose"}`}
      </p>
    </div>
  );
}

function Wurf({
  show,
  phase,
  zeiger,
}: {
  show: Show;
  phase: Extract<Phase, { art: "dreh" | "treffer" }>;
  zeiger: React.RefObject<HTMLSpanElement | null>;
}) {
  const { seiten } = show.paarungen[phase.paarung];
  const feld = (seite: 0 | 1) => {
    const steht = seite < phase.seite || (seite === phase.seite && phase.art === "treffer");
    const laeuft = seite === phase.seite && phase.art === "dreh";
    const klasse = "block truncate pb-[0.12em] text-4xl font-semibold leading-[1.1] tracking-[-0.035em] lg:text-[3.4vw]";
    if (steht)
      return (
        <span key={`${seite}:steht`} aria-live="polite" className={`${klasse} show-name`}>
          {seiten[seite].name}
        </span>
      );
    return (
      <span key={`${seite}:offen`} aria-hidden className={`${klasse} text-[#6e6e73]`}>
        <span ref={laeuft ? zeiger : undefined}>{laeuft ? "" : "?"}</span>
        {laeuft && "\u200b"}
      </span>
    );
  };
  return (
    <div>
      <p className="mb-3 text-lg font-medium tabular-nums text-[#a1a1a6] lg:mb-[2vw] lg:text-[1.5vw]">
        {show.titel}, Spiel {phase.paarung + 1} von {show.paarungen.length}
      </p>
      {feld(0)}
      <p className="my-1 text-lg font-medium text-[#a1a1a6] lg:my-[0.8vw] lg:text-[1.5vw]">gegen</p>
      {feld(1)}
    </div>
  );
}

/** Schriftgröße, bei der auch der längste Name in eine Zeile passt. */
const passend = (namen: string[], max: number) =>
  `min(${max}vw, ${(86 / (Math.max(...namen.map((n) => n.length)) * 0.58)).toFixed(2)}vw, 17vh)`;

function Paar({ show, nr }: { show: Show; nr: number }) {
  const { seiten, ort, beginn } = show.paarungen[nr];
  const groesse = passend(seiten.map((s) => s.name), 13);
  const name = (s: ShowTeilnehmer, klasse: string) => (
    <div className={klasse}>
      <div className="whitespace-nowrap font-semibold leading-[1.08] tracking-[-0.045em]" style={{ fontSize: groesse }}>
        {s.name}
      </div>
      {s.bilanz && <div className="text-lg font-medium tabular-nums text-[#a1a1a6] lg:text-[1.7vw]">Bilanz {s.bilanz}</div>}
    </div>
  );
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-[2.2vh] px-4 pb-10 text-center">
      {name(seiten[0], "show-links")}
      <div className="show-gegen text-2xl font-medium text-[#eab94d] lg:text-[2.4vw]">gegen</div>
      {name(seiten[1], "show-rechts")}
      <div className="show-ort mt-[2vh] text-xl font-medium tabular-nums text-[#a1a1a6] lg:text-[1.9vw]">
        {ort}, {uhrzeit(beginn)} Uhr
      </div>
    </div>
  );
}

function Freilos({ show }: { show: Show }) {
  const namen = show.freilose.map((f) => f.name);
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-[3vh] px-4 pb-10 text-center">
      <p className="show-gegen text-2xl font-medium text-[#eab94d] lg:text-[2.4vw]">Übrig {namen.length === 1 ? "bleibt" : "bleiben"}</p>
      <div className="show-links">
        {namen.map((n) => (
          <div
            key={n}
            className="whitespace-nowrap font-semibold leading-[1.08] tracking-[-0.045em]"
            style={{ fontSize: `min(${passend(namen, 13)}, ${(56 / namen.length).toFixed(1)}vh)` }}
          >
            {n}
          </div>
        ))}
      </div>
      <p className="show-ort text-xl font-medium text-[#a1a1a6] lg:text-[1.9vw]">{show.freilosText}</p>
    </div>
  );
}

function Ende({ show }: { show: Show }) {
  // Hier in der Reihenfolge des Spielplans
  const paarungen = [...show.paarungen].sort((a, b) => a.beginn.localeCompare(b.beginn) || a.ort.localeCompare(b.ort, "de"));
  const karte = "show-karte rounded-2xl bg-white/[0.07] px-5 py-3 ring-1 ring-white/10 lg:rounded-[1.4vw] lg:px-[1.7vw] lg:py-[1.6vw]";
  const text = "truncate text-xl font-semibold leading-snug tracking-[-0.025em] lg:text-[2.2vw]";
  return (
    <div className="absolute inset-0 overflow-auto px-5 pb-32 pt-10 lg:px-[6vw] lg:pt-[7vh]">
      <h2 className="show-text text-4xl font-semibold tracking-[-0.045em] lg:text-[4.6vw]">{show.titel} steht.</h2>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:mt-[4vh] lg:gap-[1.1vw] xl:grid-cols-3">
        {paarungen.map((p, i) => (
          <div key={p.id} className={karte} style={{ animationDelay: `${200 + i * 70}ms` }}>
            <div className="mb-1 text-sm font-medium tabular-nums text-[#a1a1a6] lg:text-[1.1vw]">
              {p.ort}, {uhrzeit(p.beginn)} Uhr
            </div>
            {p.seiten.map((s) => (
              <div key={s.id} className={text}>
                {s.name}
              </div>
            ))}
          </div>
        ))}
      </div>
      {show.freilose.length > 0 && (
        <p
          className="show-karte mt-5 text-lg font-medium text-[#a1a1a6] lg:mt-[3vh] lg:text-[1.5vw]"
          style={{ animationDelay: `${300 + paarungen.length * 70}ms` }}
        >
          {show.freilose.length === 1 ? "Freilos" : "Freilose"}:{" "}
          <span className="text-[#f5f5f7]">{show.freilose.map((f) => f.name).join(", ")}</span>
        </p>
      )}
    </div>
  );
}
