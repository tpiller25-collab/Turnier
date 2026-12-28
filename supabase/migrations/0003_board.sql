-- Scoreboard: Geräte am Board dürfen mit einem Code Spielstände eintragen, sonst nichts.
-- Kann gefahrlos mehrfach ausgeführt werden.

create table if not exists public.board_zugang (
  turnier_id uuid primary key references public.turniere (id) on delete cascade,
  code text not null
);

-- Kein direkter Zugriff: Der Code ist nur über die Funktionen unten erreichbar.
alter table public.board_zugang enable row level security;
revoke all on public.board_zugang from anon, authenticated;

-- Liefert dem Ersteller den Code für die Boards und legt ihn beim ersten Mal an.
create or replace function public.board_code(p_turnier uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  if not exists (
    select 1 from public.turniere where id = p_turnier and owner_id = auth.uid()
  ) then
    raise exception 'Kein Zugriff auf dieses Turnier' using errcode = '42501';
  end if;
  insert into public.board_zugang (turnier_id, code)
  values (p_turnier, left(replace(gen_random_uuid()::text, '-', ''), 16))
  on conflict (turnier_id) do nothing;
  select code into v_code from public.board_zugang where turnier_id = p_turnier;
  return v_code;
end;
$$;

-- Ändert genau ein Spiel. So überschreiben sich mehrere Boards nicht gegenseitig.
create or replace function public.board_schreiben(p_turnier uuid, p_code text, p_spiel text, p_daten jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_daten jsonb;
  v_index int;
  v_spiel jsonb;
  v_neu jsonb;
  v_jetzt timestamptz;
begin
  if not exists (
    select 1 from public.turniere where id = p_turnier and owner_id = auth.uid()
  ) and not exists (
    select 1 from public.board_zugang where turnier_id = p_turnier and code = p_code
  ) then
    raise exception 'Der Board-Zugang ist ungültig' using errcode = '42501';
  end if;

  if jsonb_typeof(p_daten) is distinct from 'object' or length(p_daten::text) > 4000 then
    raise exception 'Ungültige Daten';
  end if;

  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) into v_neu
  from jsonb_each(p_daten) e
  where (e.key in ('toreHeim', 'toreGast', 'feld') and jsonb_typeof(e.value) = 'number')
     or (e.key in ('statsHeim', 'statsGast') and jsonb_typeof(e.value) = 'object')
     or (e.key = 'live' and jsonb_typeof(e.value) in ('object', 'null'));

  if (v_neu ? 'toreHeim') <> (v_neu ? 'toreGast') then
    raise exception 'Ungültiges Ergebnis';
  end if;

  select daten into v_daten from public.turniere where id = p_turnier for update;

  select (s.nr - 1)::int, s.wert into v_index, v_spiel
  from jsonb_array_elements(v_daten -> 'spiele') with ordinality as s(wert, nr)
  where s.wert ->> 'id' = p_spiel;
  if v_index is null then
    raise exception 'Dieses Spiel gibt es nicht mehr' using errcode = 'P0002';
  end if;

  -- Ein eingetragenes Ergebnis ändert nur der Ersteller.
  if jsonb_typeof(v_spiel -> 'toreHeim') = 'number' and jsonb_typeof(v_spiel -> 'toreGast') = 'number' then
    if v_neu ? 'toreHeim' and (v_neu -> 'toreHeim' <> v_spiel -> 'toreHeim' or v_neu -> 'toreGast' <> v_spiel -> 'toreGast') then
      raise exception 'Für dieses Spiel ist schon ein anderes Ergebnis eingetragen' using errcode = 'P0001';
    end if;
    return;
  end if;

  v_jetzt := date_trunc('milliseconds', clock_timestamp());
  v_daten := jsonb_set(v_daten, array['spiele', v_index::text], v_spiel || v_neu);
  v_daten := jsonb_set(
    v_daten, '{geaendertAm}',
    to_jsonb(to_char(v_jetzt at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
  );
  update public.turniere set daten = v_daten, geaendert_am = v_jetzt where id = p_turnier;
end;
$$;

revoke execute on function public.board_code(uuid) from public, anon;
grant execute on function public.board_code(uuid) to authenticated;
revoke execute on function public.board_schreiben(uuid, text, text, jsonb) from public;
grant execute on function public.board_schreiben(uuid, text, text, jsonb) to anon, authenticated;

-- Die Schnittstelle soll die neuen Funktionen sofort kennen.
notify pgrst, 'reload schema';
