/** Töne der Auslosungsshow, im Browser erzeugt. Browser erlauben Ton erst nach einem Klick auf der Seite. */
const SCHLUESSEL = "turnierplaner:show-ton";

export function tonGewuenscht(): boolean {
  try {
    return localStorage.getItem(SCHLUESSEL) === "1";
  } catch {
    return false;
  }
}

export function merkeTon(an: boolean) {
  try {
    localStorage.setItem(SCHLUESSEL, an ? "1" : "0");
  } catch {
    // Ohne Speicher gilt die Wahl nur für diese Show
  }
}

let kontext: AudioContext | null = null;

function klang(): AudioContext | null {
  try {
    kontext ??= new AudioContext();
    if (kontext.state === "suspended") void kontext.resume();
    return kontext.state === "running" ? kontext : null;
  } catch {
    return null;
  }
}

/** Beim Einschalten per Klick aufrufen, damit der Browser den Ton freigibt. */
export function tonFreigeben() {
  klang();
}

function schwingung(k: AudioContext, art: OscillatorType, von: number, bis: number, laut: number, dauer: number, ab = 0) {
  const t = k.currentTime + ab;
  const o = k.createOscillator();
  const g = k.createGain();
  o.type = art;
  o.frequency.setValueAtTime(von, t);
  o.frequency.exponentialRampToValueAtTime(bis, t + dauer);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(laut, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
  o.connect(g).connect(k.destination);
  o.start(t);
  o.stop(t + dauer + 0.02);
}

/** Leises Klicken, wenn ein Name am Zeiger vorbeiläuft. */
export function tonTick() {
  const k = klang();
  if (k) schwingung(k, "triangle", 1500, 900, 0.05, 0.035);
}

/** Dumpfer Einschlag des Darts. */
export function tonTreffer() {
  const k = klang();
  if (!k) return;
  schwingung(k, "sine", 170, 48, 0.7, 0.28);
  schwingung(k, "triangle", 900, 160, 0.18, 0.06);
}

/** Weicher Akkord, wenn die Paarung steht. */
export function tonPaarung() {
  const k = klang();
  if (!k) return;
  [261.6, 392, 523.3, 659.3].forEach((f, i) => schwingung(k, "sine", f, f, 0.13, 1.6, i * 0.07));
}
