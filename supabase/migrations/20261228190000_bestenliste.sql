-- Bestenliste: Gespeichert werden nur Spitzname, Punkte, Stufe, Fahrzeug und Zeitpunkt.
create table public.bestenliste (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 3 and 14 and name = btrim(name)),
  punkte integer not null check (punkte between 1 and 200000),
  stufe smallint not null check (stufe between 1 and 10),
  fahrzeug text not null check (char_length(fahrzeug) between 3 and 20),
  erstellt timestamptz not null default now()
);
create index bestenliste_punkte on public.bestenliste (punkte desc);
create index bestenliste_erstellt on public.bestenliste (erstellt);

-- Öffentlich ist nur Lesen erlaubt
alter table public.bestenliste enable row level security;
revoke all on table public.bestenliste from public, anon, authenticated, service_role;
grant select on table public.bestenliste to anon, authenticated;
grant select, insert, delete on table public.bestenliste to service_role;
create policy "Alle dürfen lesen" on public.bestenliste for select to anon, authenticated using (true);

-- Die besten 50 ab einem Zeitpunkt, jeder Spitzname nur mit seiner besten Runde
create function public.top50(seit timestamptz default '-infinity')
returns table (name text, punkte integer, stufe smallint, fahrzeug text)
language sql stable security invoker set search_path = '' as $$
  select b.name, b.punkte, b.stufe, b.fahrzeug
  from (
    select distinct on (lower(x.name)) x.name, x.punkte, x.stufe, x.fahrzeug, x.erstellt
    from public.bestenliste x
    where x.erstellt >= seit
    order by lower(x.name), x.punkte desc, x.erstellt
  ) b
  order by b.punkte desc, b.erstellt
  limit 50
$$;

-- Speichert einen geprüften Eintrag. Nur die Edge Function darf das aufrufen.
-- Bremst Massen-Einträge: insgesamt 40 pro Minute, pro Spitzname einer in 10 Sekunden.
create function public.eintrag_speichern(p_name text, p_punkte integer, p_stufe integer, p_fahrzeug text)
returns text
language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(7041);
  if (select count(*) from public.bestenliste where erstellt > now() - interval '1 minute') >= 40
    or exists (select 1 from public.bestenliste where lower(name) = lower(p_name) and erstellt > now() - interval '10 seconds')
  then
    return 'zu_oft';
  end if;
  insert into public.bestenliste (name, punkte, stufe, fahrzeug) values (p_name, p_punkte, p_stufe, p_fahrzeug);
  return 'ok';
end
$$;

revoke all on function public.top50(timestamptz) from public, anon, authenticated, service_role;
revoke all on function public.eintrag_speichern(text, integer, integer, text) from public, anon, authenticated, service_role;
grant execute on function public.top50(timestamptz) to anon, authenticated, service_role;
grant execute on function public.eintrag_speichern(text, integer, integer, text) to service_role;
