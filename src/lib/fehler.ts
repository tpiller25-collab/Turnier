/** Macht aus beliebigen Fehlern (auch Supabase-Fehlerobjekten) einen lesbaren deutschen Text. */
export function fehlerText(e: unknown): string {
  if (typeof e === "string") return e;
  const f = (e ?? {}) as { message?: string; code?: string; details?: string; hint?: string };
  const nachricht = f.message ?? (e instanceof Error ? e.message : "");
  const code = f.code ?? "";

  // Bei Funkloch hilft der technische Text (samt Stacktrace) niemandem. Safari meldet "Load failed".
  if (/failed to fetch|networkerror|load failed/i.test(nachricht)) return "Keine Verbindung. Bitte das Internet prüfen.";

  let tipp = "";
  if (code === "PGRST202")
    tipp = "Das Scoreboard ist in Supabase noch nicht eingerichtet. Bitte 0003_board.sql im SQL Editor ausführen.";
  else if (/Board-Zugang/.test(nachricht))
    tipp = "Dieses Gerät hat keinen Zugang zum Board. Bitte den QR-Code am Board neu scannen.";
  else if (code === "PGRST205" || code === "42P01" || /could not find the table|does not exist/i.test(nachricht))
    tipp = "Die Tabelle „turniere“ fehlt in Supabase. Bitte das SQL aus supabase/migrations im SQL Editor ausführen.";
  else if (/anonymous sign-ins are disabled/i.test(nachricht))
    tipp = "In Supabase unter Authentication → Sign In / Providers „Allow anonymous sign-ins“ einschalten.";
  else if (code === "42501" || /row-level security/i.test(nachricht))
    tipp = "Keine Berechtigung. Nur wer das Turnier angelegt hat, darf es ändern.";
  else if (code === "over_email_send_rate_limit" || /rate limit/i.test(nachricht))
    tipp = "Gerade wurden zu viele E-Mails verschickt. Bitte in ein paar Minuten noch einmal versuchen.";
  else if (/invalid api key|no api key/i.test(nachricht))
    tipp = "Der Supabase-Schlüssel stimmt nicht. Bitte NEXT_PUBLIC_SUPABASE_ANON_KEY prüfen.";

  const technisch = [nachricht, f.details, f.hint, code && `Code ${code}`].filter(Boolean).join(" · ");
  if (tipp) return `${tipp} (${technisch || "unbekannter Fehler"})`;
  return technisch || (() => { try { return JSON.stringify(e); } catch { return String(e); } })();
}
