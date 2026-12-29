export type Sportart = "fussball" | "handball" | "basketball" | "volleyball" | "darts";

export type Format = "gruppen_ko" | "gruppen" | "ko" | "schweizer";

export interface Team {
  id: string;
  name: string;
}

export interface Gruppe {
  id: string;
  name: string; // "A", "B", ...
  teamIds: string[];
}

/** Woher ein Team in einem K.-o.-Spiel kommt. */
export type Quelle =
  | { typ: "team"; teamId: string }
  | { typ: "gruppe"; gruppeId: string; platz: number }
  /** Schweizer System: Paarung steht erst nach der Auslosung dieser Runde fest. */
  | { typ: "auslosung"; runde: number }
  | { typ: "sieger"; spielId: string }
  | { typ: "verlierer"; spielId: string };

export interface Spiel {
  id: string;
  phase: "gruppe" | "ko";
  gruppeId?: string;
  /** Spieltag in der Gruppe bzw. K.-o.-Runde (1 = erste Runde). */
  runde: number;
  /** Anzeigename der K.-o.-Runde, z. B. "Halbfinale". */
  rundenName?: string;
  /** Nur Platzierungsspiele: bester Platz, um den es geht. Sie gehören nicht zum K.-o.-Baum. */
  platz?: number;
  /** Nummer des Spiels innerhalb der K.-o.-Runde, für die Anordnung im Baum. */
  position?: number;
  heim: Quelle;
  gast: Quelle;
  feld: number; // Index in einstellungen.felder
  beginn: string; // ISO-Zeitpunkt
  toreHeim: number | null;
  toreGast: number | null;
  /** Entscheidung bei Gleichstand im K.-o.-Spiel (Elfmeter, 7m-Werfen). */
  entscheidungHeim?: number | null;
  entscheidungGast?: number | null;
  /** Nur Darts: freiwillige Statistik pro Spieler. */
  statsHeim?: DartsStats;
  statsGast?: DartsStats;
  /** Nur Darts: Zwischenstand, solange das Spiel am Scoreboard läuft. */
  live?: LiveStand | null;
}

export interface LiveStand {
  /** Gerät, auf dem gezählt wird. */
  geraet: string;
  /** Legs bzw. Sätze, je nach Modus. */
  heim: number;
  gast: number;
  /** Nur bei Sätzen: Legs im laufenden Satz. */
  legsHeim?: number;
  legsGast?: number;
  /** Restpunkte nach der letzten fertigen Aufnahme. Fehlt bei Geräten mit älterem Stand der App. */
  restHeim?: number;
  restGast?: number;
  /** Wer gerade wirft. */
  amZug?: "heim" | "gast";
}

export interface DartsStats {
  /** 3-Dart-Average im Spiel. */
  average?: number | null;
  /** Anzahl 180er. */
  hundertachtzig?: number | null;
  /** Höchstes Finish (Checkout) im Spiel. Bei neuen Einträgen das Maximum von finishes. */
  highFinish?: number | null;
  /** Alle notierten Finishes im Spiel, z. B. [121, 104, 100]. */
  finishes?: number[];
  /** Nur vom Scoreboard: Werte, die sich aus den einzelnen Darts ergeben. */
  wuerfe?: WurfStats;
}

/** Nur Summen und Bestwerte, damit sich mehrere Spiele zusammenrechnen lassen. */
export interface WurfStats {
  darts: number;
  punkte: number;
  /** Die ersten neun Darts jedes Legs. */
  first9Darts: number;
  first9Punkte: number;
  /** Aufnahmen mit 60 bis 99, 100 bis 139 und 140 bis 179 Punkten. */
  ab60: number;
  ab100: number;
  ab140: number;
  hoechsteAufnahme: number;
  /** Darts, mit denen das Leg hätte enden können, und wie viele davon trafen. */
  checkoutDarts: number;
  checkouts: number;
  /** Wenigste Darts in einem gewonnenen Leg. */
  bestesLeg: number | null;
  triple: number;
  triple20: number;
  bull: number;
  daneben: number;
  /** Pfeile je Feld, z. B. { T20: 12, S5: 4, D25: 1, "0": 2 }. Fehlt bei älteren Spielen. */
  felder?: Record<string, number>;
}

export interface Einstellungen {
  format: Format;
  gruppenAnzahl: number;
  /** Beim Schweizer System: so viele kommen aus der Tabelle in die K.-o.-Runde (0 = keine). */
  weiterProGruppe: number;
  /** Nur Schweizer System: Anzahl der Runden vor der K.-o.-Phase. */
  schweizerRunden?: number;
  felder: string[];
  start: string; // ISO-Zeitpunkt
  spielMinuten: number;
  pauseMinuten: number;
  punkteSieg: number;
  punkteUnentschieden: number;
  punkteNiederlage: number;
  spielUmPlatz3: boolean;
  /** Nur Darts, ältere Turniere: Legs zum Sieg für alle Runden. */
  legsZumSieg?: number;
  /** Nur Darts: Modus je Runde, Schlüssel "gruppe", "schweizer:1" (Runde) oder der K.-o.-Rundenname. */
  dartsModus?: Record<string, DartsModus>;
  /** Nur Darts: Startpunktzahl pro Leg (501 oder 301). Fehlt bei älteren Turnieren, dann 501. */
  startPunkte?: StartPunkte;
}

export interface DartsModus {
  einheit: "legs" | "saetze";
  /** First to N: so viele Legs bzw. Sätze braucht man zum Sieg. */
  zumSieg: number;
  /** Womit ein Leg enden darf: nur Double oder nur Single. Fehlt: Double Out. */
  out?: "single" | "double";
  /** 501 oder 301 in dieser Runde. Fehlt: Turnier-Einstellung startPunkte. */
  startPunkte?: StartPunkte;
}

export interface Turnier {
  id: string;
  name: string;
  sportart: Sportart;
  erstelltAm: string;
  geaendertAm: string;
  teams: Team[];
  gruppen: Gruppe[];
  spiele: Spiel[];
  einstellungen: Einstellungen;
  /** Verweis auf die Bilder der Teilnehmer. Sie liegen getrennt, damit Live-Updates klein bleiben. */
  bilder?: { id: string; stand: string };
  /** Zuletzt gestartete Auslosungsshow. Offene Ansichten spielen sie ab, sobald start neuer wird. */
  auslosung?: { start: string; runde: ShowRunde };
}

/** Schweizer Runde oder die erste K.-o.-Runde. */
export type ShowRunde = number | "ko";

export type StartPunkte = 501 | 301;
