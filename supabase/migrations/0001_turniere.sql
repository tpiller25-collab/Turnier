-- Turniere werden als ein JSON-Dokument gespeichert (Teams, Gruppen, Spiele, Einstellungen).
-- Lesen darf jeder mit dem Link, schreiben nur der Ersteller (anonyme Anmeldung reicht).

create table if not exists public.turniere (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  sportart text not null check (sportart in ('fussball', 'handball', 'basketball', 'volleyball', 'darts')),
  daten jsonb not null,
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now()
);

create index if not exists turniere_owner_idx on public.turniere (owner_id, geaendert_am desc);

alter table public.turniere enable row level security;

-- Neuere Supabase-Projekte geben neuen Tabellen keine Rechte mehr automatisch.
grant select on public.turniere to anon, authenticated;
grant insert, update, delete on public.turniere to authenticated;

create policy "Turniere sind öffentlich lesbar"
  on public.turniere for select
  using (true);

create policy "Ersteller legt Turnier an"
  on public.turniere for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

create policy "Ersteller ändert Turnier"
  on public.turniere for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "Ersteller löscht Turnier"
  on public.turniere for delete
  to authenticated
  using (owner_id = (select auth.uid()));

-- Live-Updates für Zuschauer
alter publication supabase_realtime add table public.turniere;
