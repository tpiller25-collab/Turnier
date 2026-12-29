# Turnierplaner

Online-Turnierplaner für Fußball, Handball, Basketball und Volleyball. Teams eintragen, Modus wählen, und der Planer erstellt Gruppen, Spielplan mit Feldern und Uhrzeiten, Live-Tabellen und den K.-o.-Baum.

## Funktionen

- **Auslosungsshow:** Beim Auslosen dreht sich auf allen offenen Geräten eine Dartscheibe mit den Namen, ein Dart deckt Paarung für Paarung auf
- **Modi:** Gruppen + K.-o., Schweizer System (Runde für Runde ausgelost, danach optional K.-o.), nur Gruppen (Liga), nur K.-o. (mit Freilosen, wenn die Teamzahl keine Zweierpotenz ist)
- **Spielplan:** jeder gegen jeden je Gruppe, verteilt auf beliebig viele Spielfelder und Zeitslots; kein Team spielt doppelt, wenn möglich mit Pause zwischen zwei Spielen
- **K.-o.-Runde:** Gruppenerste gegen Gruppenzweite über Kreuz, Teams aus derselben Gruppe treffen sich nicht sofort; optional Spiel um Platz 3
- **Ergebnisse:** direkt im Spielplan eintippen; Tabellen und Turnierbaum aktualisieren sich sofort
- **Regeln je Sportart:** Punktevergabe, Spielzeit, Tore/Punkte/Sätze, kein Unentschieden bei Basketball und Volleyball, Elfmeterschießen bzw. 7m-Werfen bei Gleichstand im K.-o.-Spiel
- **Tabelle:** Punkte, Differenz, mehr erzielte Tore, direkter Vergleich
- **Live-Ansicht** für Bildschirm oder Beamer in der Halle: laufende und nächste Spiele, letzte Ergebnisse, Tabellen, Turnierbaum
- **Scoreboard (Darts):** Gerät am Board einchecken, Dart für Dart eintippen; empfohlener Checkout-Weg und Checkout-Tabelle passend zu Single oder Double Out; Legs, Ergebnis, Average, First 9, Checkout-Quote, 180er, Finishes und weitere Statistiken entstehen automatisch
- **QR-Code:** druckfertiges A4-Blatt zum Aufhängen; Zuschauer scannen es und landen am Handy direkt in der Live-Ansicht

## Lokal starten

```bash
npm install
npm run dev
```

Dann http://localhost:3000 öffnen. Ohne weitere Einrichtung werden Turniere im Browser (localStorage) gespeichert.

```bash
npm test        # Tests der Turnierlogik
npm run lint
npm run build
```

## Supabase anbinden

1. Projekt auf https://supabase.com anlegen.
2. Unter *Authentication → Sign In / Providers* **Anonymous Sign-Ins** aktivieren. Jedes Gerät bekommt so automatisch ein Konto; nur wer ein Turnier angelegt hat, darf es bearbeiten. Lesen (z. B. Live-Ansicht) darf jeder mit dem Link.
3. Den Inhalt von `supabase/migrations/0001_turniere.sql` im SQL-Editor ausführen.
   Danach ebenso `0002_darts.sql` und `0003_board.sql` (Scoreboard: Zugang für Geräte am Board, ohne Anmeldung, nur für Spielstände).
4. Unter *Authentication → URL Configuration* die **Site URL** auf die Adresse der App setzen (z. B. `https://turnier-peach.vercel.app`) und unter **Redirect URLs** `https://turnier-peach.vercel.app/**` sowie für lokale Tests `http://localhost:3000/**` eintragen. Sonst führen die Anmeldelinks ins Leere.
5. `.env.example` nach `.env.local` kopieren und URL und Publishable Key eintragen.

### Anmeldung

Ohne Anmeldung bekommt jedes Gerät ein anonymes Konto. Wer sich per E-Mail-Link anmeldet, sieht seine Turniere auf allen Geräten. Meldet sich ein anonymes Gerät mit einer neuen Adresse an, wird die E-Mail an das bestehende Konto gehängt und alle Turniere bleiben erhalten.

Sobald die Variablen gesetzt sind, speichert die App in Supabase, und Zuschauer sehen Ergebnisse in Echtzeit.

## Deployment auf Vercel

Repository in Vercel importieren und die beiden Variablen `NEXT_PUBLIC_SUPABASE_URL` und `NEXT_PUBLIC_SUPABASE_ANON_KEY` unter *Settings → Environment Variables* eintragen.

## Aufbau

- `src/lib/turnier/` – Turnierlogik ohne UI: Spielplan (`generator.ts`), Tabellen und K.-o.-Auflösung (`auswertung.ts`), Regeln je Sportart (`sportarten.ts`)
- `src/lib/speicher/` – Speicherung lokal oder in Supabase
- `src/components/` – Oberfläche (Spielplan, Tabelle, K.-o.-Baum, Live-Ansicht)
- `src/app/` – Seiten: Start, `/neu`, `/turnier/[id]`, `/turnier/[id]/live`, `/turnier/[id]/aushang`, `/turnier/[id]/boards` (QR-Codes fürs Scoreboard), `/turnier/[id]/board` (Scoreboard)
