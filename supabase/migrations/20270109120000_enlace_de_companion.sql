-- Enlace opcional de Magic Companion en torneos y eventos. Un torneo sin enlace propio
-- muestra el de su evento, igual que con la imagen.
--
-- Requiere 20270108120000_sede_en_la_pagina_del_torneo.sql. Redefine completas
-- public.save_event, event_internal.summary y event_internal.tournament_snapshot, y solo
-- les agrega el enlace.

BEGIN;

-- Solo de wizards.com: el botón dice que abre Companion y no puede llevar a otro sitio.
ALTER TABLE public.tournaments ADD COLUMN IF NOT EXISTS companion_url text NOT NULL DEFAULT '';
ALTER TABLE public.tournaments DROP CONSTRAINT IF EXISTS tournaments_companion_url_check;
ALTER TABLE public.tournaments ADD CONSTRAINT tournaments_companion_url_check CHECK (
  companion_url = '' OR (char_length(companion_url) <= 300
    AND companion_url ~ '^https://([a-z0-9-]+[.])*wizards[.]com/[^[:space:]]*$')
);

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS companion_url text NOT NULL DEFAULT '';
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_companion_url_check;
ALTER TABLE public.events ADD CONSTRAINT events_companion_url_check CHECK (
  companion_url = '' OR (char_length(companion_url) <= 300
    AND companion_url ~ '^https://([a-z0-9-]+[.])*wizards[.]com/[^[:space:]]*$')
);

-- Pausar o terminar un evento con una versión anterior de la app no envía el enlace:
-- entonces se conserva el que tenía.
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
    venue_id, price, visibility, status, naming, language, companion_url,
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
    coalesce(payload->>'companionUrl', ''),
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
    companion_url = coalesce(payload->>'companionUrl', events.companion_url),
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

CREATE OR REPLACE FUNCTION event_internal.summary(e public.events) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select jsonb_build_object(
    'id', e.id, 'name', e.name, 'information', e.information, 'format', e.format,
    'plannedRounds', e.planned_rounds, 'maxPlayers', e.max_players, 'maxTables', e.max_tables,
    'tracksKills', e.tracks_kills, 'tracksFirstBlood', e.tracks_first_blood,
    'tracksWinMethod', e.tracks_win_method, 'winMethods', e.win_methods,
    'maxBracket', e.max_bracket, 'ruleTags', e.rule_tags,
    'venue', v.name, 'country', v.country, 'province', v.province, 'canton', v.canton,
    'venuePublic', directory.id is not null, 'price', e.price, 'naming', e.naming,
    'imagePath', e.image_path, 'companionUrl', e.companion_url,
    'visibility', e.visibility, 'status', e.status,
    'startsOn', e.starts_on, 'startTime', to_char(e.start_time, 'HH24:MI'),
    'timeZone', e.time_zone, 'frequency', e.frequency, 'weekdays', e.weekdays,
    'endsOn', e.ends_on, 'target', e.target,
    'exceptions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'date', x.event_date, 'status', x.status, 'players', x.players
      ) order by x.event_date)
      from public.event_exceptions x where x.event_id = e.id
    ), '[]'::jsonb),
    'completed', count(*) filter (where t.status = 'finalizado'),
    'completedDates', coalesce(jsonb_agg(t.event_date order by t.event_date)
      filter (where t.status = 'finalizado'), '[]'::jsonb),
    'activeTimes', coalesce(jsonb_object_agg(to_char(t.event_date,'YYYY-MM-DD'),
      to_char(t.event_starts_at at time zone e.time_zone, 'HH24:MI'))
      filter (where t.status <> 'finalizado'), '{}'::jsonb),
    'activeDates', coalesce(jsonb_agg(t.event_date order by t.event_date)
      filter (where t.status <> 'finalizado'), '[]'::jsonb)
  ) || case when directory.id is not null or e.owner_id = auth.uid() then
    event_internal.venue_contact(v) || jsonb_build_object('venueId', v.id)
  else
    event_internal.venue_contact(null::public.venues) || jsonb_build_object('venueId', null)
  end
  from public.venues v
  left join event_internal.published_venues directory on directory.id = v.id
  left join public.tournaments t on t.event_id = e.id
  where v.id = e.venue_id and v.owner_id = e.owner_id
  group by v.id, directory.id;
$$;
REVOKE ALL ON FUNCTION event_internal.summary(public.events) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION event_internal.tournament_snapshot(t public.tournaments, with_identity boolean) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select jsonb_build_object(
    'id', t.id, 'name', t.name, 'format', t.format, 'information', t.information, 'plannedRounds', t.planned_rounds,
    'status', t.status, 'isPublic', t.is_public, 'publicSlug', t.public_slug,
    'maxPlayers', t.max_players, 'maxTables', t.max_tables,
    'eventId', t.event_id, 'eventDate', t.event_date, 'eventStartsAt', t.event_starts_at,
    'eventNumber', t.event_number,
    'venueId', (select v.id from event_internal.published_venues v
      where v.id = coalesce(t.venue_id, (select e.venue_id from public.events e where e.id = t.event_id))),
    'venuePlace', (select jsonb_build_object('name', v.name, 'canton', v.info -> 'canton',
        'province', v.info -> 'province', 'country', v.info -> 'country')
      from event_internal.published_venues v
      where v.id = coalesce(t.venue_id, (select e.venue_id from public.events e where e.id = t.event_id))),
    'imagePath', t.image_path,
    'eventImagePath', (select e.image_path from public.events e where e.id = t.event_id),
    'companionUrl', t.companion_url,
    'eventCompanionUrl', (select e.companion_url from public.events e where e.id = t.event_id),
    'tracksKills', t.tracks_kills, 'tracksFirstBlood', t.tracks_first_blood,
    'tracksWinMethod', t.tracks_win_method, 'winMethods', to_jsonb(t.win_methods),
    'maxBracket', t.max_bracket, 'ruleTags', to_jsonb(t.rule_tags),
    'players', coalesce((select jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.name, 'active', p.is_active, 'tieBreaker', p.tie_breaker,
      'avatarUrl', p.avatar_url,
      -- Un identificador por evento sin exponer el UUID de la cuenta.
      'profileId', case when with_identity and p.profile_id is not null then
        encode(sha256(uuid_send(t.event_id) || uuid_send(p.profile_id)), 'hex') end,
      'deck', case when p.deck_name is null then null else jsonb_build_object(
        'name', p.deck_name, 'url', p.deck_url, 'commander', p.deck_commander,
        'commanderImage', p.deck_commander_image, 'colors', p.deck_colors
      ) end
    ) order by p.name) from players p where p.tournament_id = t.id), '[]'::jsonb),
    'rounds', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'number', r.number, 'status', r.status, 'seed', r.seed, 'startedAt', r.started_at, 'endedAt', r.ended_at, 'pods', coalesce((select jsonb_agg(jsonb_build_object('id', po.id, 'number', po.number, 'finishedAt', po.finished_at, 'playerIds', coalesce((select jsonb_agg(pp.player_id order by pp.player_id) from pod_players pp where pp.pod_id = po.id), '[]'::jsonb), 'results', coalesce((select jsonb_agg(jsonb_build_object('playerId', pr.player_id, 'points', pr.points, 'kills', pr.kills, 'firstBlood', pr.first_blood, 'outcome', pr.outcome, 'winMethod', pr.win_method) order by pr.player_id) from pod_results pr where pr.pod_id = po.id), '[]'::jsonb)) order by po.number) from pods po where po.round_id = r.id), '[]'::jsonb)) order by r.number) from rounds r where r.tournament_id = t.id), '[]'::jsonb),
    'createdAt', t.created_at
  );
$$;
REVOKE ALL ON FUNCTION event_internal.tournament_snapshot(public.tournaments, boolean)
  FROM PUBLIC, anon, authenticated;

COMMIT;
