-- Idioma del nombre de las jornadas: «Liga · Fecha 6 de 8» o «Liga · Matchday 6 of 8»
-- (docs/decisions/0014-directorio-de-sedes.md). Requiere
-- 20261225120000_directorio_de_sedes.sql. El formulario envía el idioma de quien
-- organiza. No renombra las jornadas ya creadas.

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS language text NOT NULL DEFAULT 'es'
  CHECK (language IN ('es', 'en'));

-- Redefinida completa: solo cambia el título con naming = 'number'.
CREATE OR REPLACE FUNCTION event_internal.generate_today(e public.events) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  today date := (now() at time zone e.time_zone)::date;
  tid uuid;
  edition integer;
  title text;
  attempts integer := 0;
begin
  if e.status <> 'active' or not event_internal.scheduled(e, today)
    or exists (select from public.event_exceptions where event_id = e.id and event_date = today)
    or exists (select from public.tournaments where event_id = e.id and event_date = today)
    or (e.target is not null and (select count(*) from public.tournaments where event_id = e.id) >= e.target)
    or not exists (
      select from public.profiles where id = e.owner_id and role_locked and role = 'organizer' and suspended_at is null
    )
  then return; end if;

  -- El proceso y el guardado tienen bloqueada la serie. Las jornadas retiradas
  -- sin jugar no reservan un número y nunca se renumeran las que ya existen.
  select coalesce(max(t.event_number), 0) + 1 into edition
  from public.tournaments t where t.event_id = e.id;
  title := case e.naming
    when 'date' then e.name || ' · ' || to_char(today, 'DD/MM/YYYY')
    when 'number' then e.name || case e.language when 'en' then ' · Matchday ' else ' · Fecha ' end || edition ||
      case when edition <= e.target
        then case e.language when 'en' then ' of ' else ' de ' end || e.target else '' end
    else e.name
  end;

  insert into public.tournaments (
    event_id, event_date, event_starts_at, event_number, owner_id, name, information, format, planned_rounds,
    max_players, max_tables, status, is_public, tracks_kills, tracks_first_blood,
    tracks_win_method, win_methods, max_bracket, rule_tags
  ) values (
    e.id, today, (today + e.start_time) at time zone e.time_zone, edition, e.owner_id, title,
    e.information, e.format, e.planned_rounds, e.max_players, e.max_tables, 'activo',
    e.visibility = 'public', e.tracks_kills, e.tracks_first_blood, e.tracks_win_method,
    e.win_methods, e.max_bracket, e.rule_tags
  ) on conflict (event_id, event_date) where event_id is not null do nothing returning id into tid;
  if tid is null then return; end if;

  -- Mismo formato que create_or_rotate_tournament_join_link. El cron no tiene
  -- sesión de usuario y no puede usar la RPC del organizador.
  loop
    begin
      insert into public.tournament_join_links (tournament_id, token, code)
      values (tid, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
              public.generate_tournament_join_code());
      return;
    exception when unique_violation then
      attempts := attempts + 1;
      if attempts >= 10 then raise; end if;
    end;
  end loop;
end;
$$;
REVOKE ALL ON FUNCTION event_internal.generate_today(public.events) FROM PUBLIC, anon, authenticated;

-- Redefinida completa: solo añade language. Pausar o terminar no lo envía y
-- conserva el que tenía.
CREATE OR REPLACE FUNCTION public.save_event(payload jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  account uuid := auth.uid();
  requested_id uuid := (payload->>'id')::uuid;
  selected_venue uuid := nullif(payload->>'venueId', '')::uuid;
  series public.events%rowtype;
begin
  if not public.is_organizer() then raise exception 'event_forbidden'; end if;
  -- Serializar por perfil antes de contar eventos que aún admiten jornadas.
  perform 1 from public.profiles where id = account and suspended_at is null for update;
  if not found then raise exception 'event_forbidden'; end if;
  if requested_id is not null and not exists (
    select from public.events where id = requested_id and owner_id = account for update
  ) then raise exception 'event_forbidden'; end if;
  perform 1 from public.venues where id = selected_venue and owner_id = account for key share;
  if not found then raise exception 'event_venue'; end if;
  if not exists (select from pg_timezone_names where name = payload->>'timeZone') then
    raise exception 'event_time_zone';
  end if;
  if payload->>'startsOn' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    or payload->>'endsOn' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    or payload->>'startTime' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
  then raise exception 'event_dates'; end if;

  insert into public.events (
    id, owner_id, name, information, format, planned_rounds, max_players, max_tables,
    tracks_kills, tracks_first_blood, tracks_win_method, win_methods, max_bracket, rule_tags,
    venue_id, price, visibility, status, naming, language,
    starts_on, start_time, time_zone, frequency, weekdays, ends_on, target
  ) values (
    coalesce(requested_id, gen_random_uuid()), account, btrim(payload->>'name'),
    payload->>'information', btrim(payload->>'format'), (payload->>'plannedRounds')::integer,
    (payload->>'maxPlayers')::integer, (payload->>'maxTables')::integer,
    (payload->>'tracksKills')::boolean, (payload->>'tracksFirstBlood')::boolean,
    (payload->>'tracksWinMethod')::boolean, array(select jsonb_array_elements_text(payload->'winMethods')),
    (payload->>'maxBracket')::smallint, array(select jsonb_array_elements_text(payload->'ruleTags')),
    selected_venue, payload->>'price', payload->>'visibility', payload->>'status',
    coalesce(payload->>'naming', 'date'), coalesce(payload->>'language', 'es'),
    (payload->>'startsOn')::date, (payload->>'startTime')::time, payload->>'timeZone',
    payload->>'frequency', array(select jsonb_array_elements_text(payload->'weekdays')::integer),
    (payload->>'endsOn')::date, (payload->>'target')::integer
  ) on conflict (id) do update set
    name = excluded.name, information = excluded.information, format = excluded.format,
    planned_rounds = excluded.planned_rounds, max_players = excluded.max_players,
    max_tables = excluded.max_tables, tracks_kills = excluded.tracks_kills,
    tracks_first_blood = excluded.tracks_first_blood, tracks_win_method = excluded.tracks_win_method,
    win_methods = excluded.win_methods, max_bracket = excluded.max_bracket, rule_tags = excluded.rule_tags,
    venue_id = excluded.venue_id, price = excluded.price, visibility = excluded.visibility, status = excluded.status,
    naming = coalesce(payload->>'naming', events.naming),
    language = coalesce(payload->>'language', events.language),
    starts_on = excluded.starts_on, start_time = excluded.start_time, time_zone = excluded.time_zone,
    frequency = excluded.frequency, weekdays = excluded.weekdays, ends_on = excluded.ends_on,
    target = excluded.target
  where events.owner_id = account
  returning * into strict series;

  if requested_id is null and series.starts_on < (now() at time zone series.time_zone)::date then
    raise exception 'event_dates';
  end if;
  if series.target is not null and series.target < (
    select count(*) from public.tournaments t where t.event_id = series.id
  ) then raise exception 'event_target'; end if;
  if series.status = 'active' and (
    select count(*) from public.events s
    where s.owner_id = account and s.status = 'active'
      and (s.ends_on is null or s.ends_on >= (now() at time zone s.time_zone)::date)
      and (s.target is null or s.target > (
        select count(*) from public.tournaments t where t.event_id = s.id and t.status = 'finalizado'
      ))
  ) > 10 then raise exception 'event_limit'; end if;

  -- Los resultados y las reglas de jornadas existentes son históricos. Su
  -- visibilidad sí cambia con el evento, incluso al retirar la publicación.
  update public.tournaments set is_public = (series.visibility = 'public')
  where event_id = series.id and is_public <> (series.visibility = 'public');
  perform event_internal.generate_today(series);
  return series.id;
end;
$$;
REVOKE ALL ON FUNCTION public.save_event(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_event(jsonb) TO authenticated;
