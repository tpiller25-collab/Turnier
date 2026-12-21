-- Darts als fünfte Sportart zulassen.
alter table public.turniere drop constraint if exists turniere_sportart_check;
alter table public.turniere
  add constraint turniere_sportart_check
  check (sportart in ('fussball', 'handball', 'basketball', 'volleyball', 'darts'));
