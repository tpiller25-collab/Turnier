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
    // Nach Ruhezustand oder Funkloch fehlen Live-Updates: einmal frisch laden
    const auffrischen = () => {
      if (document.visibilityState !== "visible") return;
      s.laden(id)
        .then((t) => {
          if (!aktiv || !t) return;
          setTurnier((alt) => (alt && alt.geaendertAm > t.geaendertAm ? alt : t));
          setStatus("bereit");
        })
        .catch(() => {});
    };
    window.addEventListener("online", auffrischen);
    document.addEventListener("visibilitychange", auffrischen);
    return () => {
      aktiv = false;
      abmelden();
      kontoAbmelden();
      window.removeEventListener("online", auffrischen);
      document.removeEventListener("visibilitychange", auffrischen);
    };
  }, [id]);

  const neuLaden = useCallback(async () => {
    const t = await speicher().laden(id);
    if (t) setTurnier(t);
  }, [id]);

  const aendern = useCallback(
    async (fn: (t: Turnier) => Turnier) => {
      if (!turnier) return;
      const anwenden = (t: Turnier) => ({ ...fn(t), geaendertAm: new Date().toISOString() });
      const neu = anwenden(structuredClone(turnier));
      setTurnier(neu);
      try {
        const gespeichert = await speicher().aendern(turnier, neu, anwenden);
        if (gespeichert !== neu) setTurnier(gespeichert);
        setFehler(null);
      } catch (e) {
        setFehler(`Speichern fehlgeschlagen: ${fehlerText(e)}`);
      }
    },
    [turnier],
  );

  return { turnier, status, darfBearbeiten, fehler, aendern, neuLaden };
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
