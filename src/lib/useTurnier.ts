"use client";

import { useCallback, useEffect, useState } from "react";
import { speicher, type Konto } from "@/lib/speicher";
import { fehlerText } from "@/lib/fehler";
import type { Turnier } from "@/lib/turnier/types";

type Status = "laedt" | "bereit" | "fehlt" | "fehler";

/** Lädt ein Turnier, hält es aktuell und speichert Änderungen. */
export function useTurnier(id: string) {
  const [turnier, setTurnier] = useState<Turnier | null>(null);
  const [status, setStatus] = useState<Status>("laedt");
  const [darfBearbeiten, setDarfBearbeiten] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    let aktiv = true;
    const s = speicher();
    s.laden(id)
      .then((t) => {
        if (!aktiv) return;
        setTurnier(t);
        setStatus(t ? "bereit" : "fehlt");
      })
      .catch((e: unknown) => {
        if (!aktiv) return;
        setFehler(fehlerText(e));
        setStatus("fehler");
      });
    const rechtePruefen = () => s.darfBearbeiten(id).then((d) => aktiv && setDarfBearbeiten(d));
    rechtePruefen();
    const abmelden = s.beobachten(id, (t) => aktiv && setTurnier(t));
    const kontoAbmelden = s.kontoBeobachten(rechtePruefen);
    return () => {
      aktiv = false;
      abmelden();
      kontoAbmelden();
    };
  }, [id]);

  const aendern = useCallback(
    async (fn: (t: Turnier) => Turnier) => {
      if (!turnier) return;
      const neu = { ...fn(structuredClone(turnier)), geaendertAm: new Date().toISOString() };
      setTurnier(neu);
      try {
        await speicher().speichern(neu);
        setFehler(null);
      } catch (e) {
        setFehler(`Speichern fehlgeschlagen: ${fehlerText(e)}`);
      }
    },
    [turnier],
  );

  return { turnier, status, darfBearbeiten, fehler, aendern };
}

/** Aktuelle Uhrzeit, die sich regelmäßig aktualisiert (für "läuft gerade"). */
export function useJetzt(intervallMs = 30_000): number {
  const [jetzt, setJetzt] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setJetzt(Date.now()), intervallMs);
    return () => clearInterval(t);
  }, [intervallMs]);
  return jetzt;
}

/** Angemeldetes Konto; undefined während des Ladens, null ohne Kontofunktion (lokal). */
export function useKonto() {
  const [konto, setKonto] = useState<Konto | null | undefined>(undefined);
  useEffect(() => {
    let aktiv = true;
    const s = speicher();
    const laden = () => s.konto().then((k) => aktiv && setKonto(k));
    laden();
    const abmelden = s.kontoBeobachten(laden);
    return () => {
      aktiv = false;
      abmelden();
    };
  }, []);
  return konto;
}
