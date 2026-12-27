"use client";

import { useEffect, useRef } from "react";
import type { ShowTeilnehmer } from "@/lib/turnier/auslosungsshow";
import { tonTick } from "./ton";

const FELD = 91; // Radius der Namensfelder
const RING = 97.5; // Außenkante des farbigen Rings

const punkt = (r: number, grad: number) => {
  const w = (grad * Math.PI) / 180;
  return `${(r * Math.cos(w)).toFixed(3)} ${(r * Math.sin(w)).toFixed(3)}`;
};

/** Ringstück zwischen zwei Radien, 0° zeigt nach rechts zum Dart. */
function stueck(innen: number, aussen: number, von: number, bis: number): string {
  // Ein ganzer Kreis lässt sich nicht als ein Bogen zeichnen
  if (bis - von >= 360) return `${stueck(innen, aussen, von, von + 180)}${stueck(innen, aussen, von + 180, von + 360)}`;
  const gross = bis - von > 180 ? 1 : 0;
  return `M${punkt(innen, von)}L${punkt(aussen, von)}A${aussen} ${aussen} 0 ${gross} 1 ${punkt(aussen, bis)}L${punkt(innen, bis)}A${innen} ${innen} 0 ${gross} 0 ${punkt(innen, von)}Z`;
}

/** Fester Wert zwischen -1 und 1 je Teilnehmer: Der Dart steckt nicht immer genau in der Mitte. */
function streuung(id: string): number {
  let h = 7;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 1009;
  return (h / 1009) * 2 - 1;
}

const weich = (p: number) => 1 - (1 - p) ** 4;

/**
 * Dartscheibe mit einem Feld pro Name. Ist ein Ziel gesetzt, dreht sie sich und kommt so zum
 * Stehen, dass es rechts beim Dart liegt.
 */
export function Scheibe({
  felder,
  ziel,
  dauer,
  getroffen,
  ton,
  amZeiger,
}: {
  felder: ShowTeilnehmer[];
  ziel: string | null;
  /** Dauer der Drehung in ms. */
  dauer: number;
  getroffen: boolean;
  ton: boolean;
  /** Meldet während der Drehung, welcher Name gerade beim Dart liegt. */
  amZeiger: (name: string) => void;
}) {
  const blatt = useRef<HTMLDivElement>(null);
  const winkel = useRef(0);
  /** Setzt die Scheibe sofort in die Endlage. */
  const anhalten = useRef<() => void>(() => {});
  const aktuell = useRef({ felder, ton, amZeiger });
  useEffect(() => {
    aktuell.current = { felder, ton, amZeiger };
  });

  const breite = 360 / felder.length;

  useEffect(() => {
    const el = blatt.current;
    const liste = aktuell.current.felder;
    const index = liste.findIndex((f) => f.id === ziel);
    if (!el || index < 0) return;
    const feld = 360 / liste.length;
    const von = winkel.current;
    const ende = -(index + 0.5) * feld + streuung(ziel!) * feld * 0.3;
    const mindestens = von + 360 * 3;
    const bis = ende + Math.ceil((mindestens - ende) / 360) * 360;
    const setze = (w: number) => {
      winkel.current = w;
      el.style.transform = `rotate(${w}deg)`;
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setze(bis);
      return;
    }
    let bild = 0;
    let start: number | null = null;
    anhalten.current = () => {
      cancelAnimationFrame(bild);
      setze(bis);
    };
    let zuletzt = -1;
    const schritt = (jetzt: number) => {
      start ??= jetzt;
      const p = Math.min(1, (jetzt - start) / dauer);
      setze(von + (bis - von) * weich(p));
      const beimDart = Math.floor((((-winkel.current % 360) + 360) % 360) / feld) % liste.length;
      if (beimDart !== zuletzt) {
        zuletzt = beimDart;
        aktuell.current.amZeiger(liste[beimDart].name);
        if (aktuell.current.ton) tonTick();
      }
      if (p < 1) bild = requestAnimationFrame(schritt);
    };
    bild = requestAnimationFrame(schritt);
    return () => cancelAnimationFrame(bild);
  }, [ziel, dauer]);

  // Wer vorspult, soll den Dart trotzdem im richtigen Feld sehen
  useEffect(() => {
    if (getroffen) anhalten.current();
  }, [getroffen]);

  // Schmale Felder und lange Namen brauchen kleinere Schrift
  const schrift = (name: string) =>
    Math.min(10, (2 * 44 * Math.tan(Math.min(80, breite / 2) * (Math.PI / 180))) * 0.62, 58 / (Math.max(4, name.length) * 0.56));

  return (
    <div className="relative aspect-square w-full">
      <div aria-hidden className="absolute inset-[-14%] rounded-full bg-[radial-gradient(closest-side,rgb(255_236_200/0.16),transparent)]" />
      <div className="absolute inset-0 rounded-full bg-[linear-gradient(145deg,#3a3a3d,#0c0c0d_45%,#1d1d1f)] shadow-[0_3rem_6rem_-1rem_rgb(0_0_0/0.9),inset_0_1px_1px_rgb(255_255_255/0.25)]" />
      <div ref={blatt} className="absolute inset-[3.5%] will-change-transform">
        <svg viewBox="-100 -100 200 200" className="block h-full w-full">
          <defs>
            <radialGradient id="show-hell" gradientUnits="userSpaceOnUse" r="100" cx="0" cy="0">
              <stop offset="0" stopColor="#fbf4e4" />
              <stop offset="1" stopColor="#e2d3b4" />
            </radialGradient>
            <radialGradient id="show-dunkel" gradientUnits="userSpaceOnUse" r="100" cx="0" cy="0">
              <stop offset="0" stopColor="#2e2e31" />
              <stop offset="1" stopColor="#141416" />
            </radialGradient>
            <radialGradient id="show-mittel" gradientUnits="userSpaceOnUse" r="100" cx="0" cy="0">
              <stop offset="0" stopColor="#6d675c" />
              <stop offset="1" stopColor="#4d483f" />
            </radialGradient>
            <radialGradient id="show-gold" gradientUnits="userSpaceOnUse" r="100" cx="0" cy="0">
              <stop offset="0" stopColor="#fff0c4" />
              <stop offset="1" stopColor="#eab94d" />
            </radialGradient>
          </defs>
          {felder.map((f, i) => {
            const von = i * breite;
            const bis = von + breite;
            // Bei ungerader Anzahl bekommt das letzte Feld einen dritten Ton, damit nie zwei gleiche nebeneinander liegen
            const mittel = i === felder.length - 1 && felder.length % 2 === 1 && felder.length > 1;
            const hell = i % 2 === 0;
            const treffer = getroffen && f.id === ziel;
            const grund = treffer ? "show-gold" : mittel ? "show-mittel" : hell ? "show-hell" : "show-dunkel";
            return (
              <g key={f.id} style={{ opacity: getroffen && !treffer ? 0.28 : 1, transition: "opacity 0.5s" }}>
                <path d={stueck(12, FELD, von, bis)} fill={`url(#${grund})`} stroke="#b9bcc2" strokeOpacity={0.55} strokeWidth={0.5} />
                <path d={stueck(FELD, RING, von, bis)} fill={hell && !mittel ? "#0f8a58" : "#c0342b"} stroke="#b9bcc2" strokeOpacity={0.55} strokeWidth={0.5} />
                <text
                  transform={`rotate(${von + breite / 2})`}
                  x={86}
                  textAnchor="end"
                  dominantBaseline="central"
                  fontSize={schrift(f.name)}
                  fontWeight={650}
                  letterSpacing="-0.02em"
                  fill={treffer || (hell && !mittel) ? "#1d1d1f" : "#f5f5f7"}
                >
                  {f.name}
                </text>
              </g>
            );
          })}
          <circle r={12} fill="#0f8a58" stroke="#b9bcc2" strokeWidth={0.7} />
          <circle r={5.5} fill="#c0342b" stroke="#b9bcc2" strokeWidth={0.5} />
        </svg>
      </div>
      {/* Licht von oben: bleibt stehen, während sich die Scheibe dreht */}
      <div aria-hidden className="absolute inset-[3.5%] rounded-full bg-[linear-gradient(160deg,rgb(255_255_255/0.22),transparent_38%,rgb(0_0_0/0.35))]" />
    </div>
  );
}

/** Der Dart kommt von rechts und bleibt am Rand der Scheibe stecken. */
export function Dart({ verzoegerung, steckt }: { verzoegerung: number; steckt: boolean }) {
  return (
    <div
      aria-hidden
      className="show-dart pointer-events-none absolute left-[93.5%] top-1/2 w-[28%]"
      style={{ animationDelay: `${steckt ? 0 : verzoegerung}ms` }}
    >
      <svg viewBox="0 0 170 50" className={`${steckt ? "show-steckt" : ""} block w-full -translate-y-1/2 drop-shadow-[0_0.8rem_0.6rem_rgb(0_0_0/0.6)]`}>
        <defs>
          <linearGradient id="show-metall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f5f5f7" />
            <stop offset="0.35" stopColor="#a1a1a6" />
            <stop offset="0.6" stopColor="#4a4a4e" />
            <stop offset="1" stopColor="#8e8e93" />
          </linearGradient>
          <linearGradient id="show-flight" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffd97a" />
            <stop offset="1" stopColor="#c98a1c" />
          </linearGradient>
        </defs>
        <path d="M0 25L34 23.6V26.4Z" fill="url(#show-metall)" />
        <rect x="33" y="20" width="56" height="10" rx="3.5" fill="url(#show-metall)" />
        {Array.from({ length: 11 }, (_, i) => (
          <rect key={i} x={42 + i * 3.6} y="20" width="1.1" height="10" fill="#1d1d1f" opacity="0.45" />
        ))}
        <rect x="88" y="23" width="40" height="4" rx="2" fill="#1d1d1f" stroke="#6e6e73" strokeWidth="0.5" />
        <path d="M118 25L134 4H160L168 10V25Z" fill="url(#show-flight)" />
        <path d="M118 25L134 46H160L168 40V25Z" fill="#a86f12" />
      </svg>
    </div>
  );
}
