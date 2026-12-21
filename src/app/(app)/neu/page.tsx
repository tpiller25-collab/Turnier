"use client";

import dynamic from "next/dynamic";

// Nur im Browser rendern: Standardwerte hängen von Datum und Zeitzone des Geräts ab.
const NeuesTurnierFormular = dynamic(() => import("@/components/NeuesTurnierFormular"), {
  ssr: false,
  loading: () => <p className="text-slate-500">Lädt …</p>,
});

export default function NeuesTurnierSeite() {
  return <NeuesTurnierFormular />;
}
