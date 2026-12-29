-- Orden de desempate elegido por torneo y por evento (docs/decisions/0021-orden-de-desempate.md).
-- Puntos, récord y win rate van siempre primero; después, los criterios de tie_breakers en su
-- orden: kills, opponents (fuerza de oponentes), time (tiempo de victoria) y firstBlood (primera
-- sangre). Lo que no está en la lista no desempata. Los torneos y eventos que ya existen quedan
-- con el orden de siempre: kills y fuerza de oponentes.
--
-- Requiere 20270117120000_foto_de_los_ganadores.sql y las anteriores. Redefine completas nueve
-- funciones a partir de su última versión y solo les agrega el desempate: generate_today,
-- save_event, summary, tournament_snapshot, save_tournament_snapshot, get_my_events,
-- get_my_player_statistics, get_my_player_tournament_results y get_public_profile.

BEGIN;

-- Los valores son los de TIE_BREAKERS en src/domain/tieBreakers.ts.
ALTER TABLE public.tournaments ADD COLUMN IF NOT EXISTS tie_breakers text[] NOT NULL
  DEFAULT ARRAY['kills', 'opponents'];
ALTER TABLE public.tournaments DROP CONSTRAINT IF EXISTS tournaments_tie_breakers_check;
ALTER TABLE public.tournaments ADD CONSTRAINT tournaments_tie_breakers_check
  CHECK (tie_breakers <@ ARRAY['kills', 'opponents', 'time', 'firstBlood'] AND cardinality(tie_breakers) <= 4);

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS tie_breakers text[] NOT NULL
  DEFAULT ARRAY['kills', 'opponents'];
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_tie_breakers_check;
ALTER TABLE public.events ADD CONSTRAINT events_tie_breakers_check
  CHECK (tie_breakers <@ ARRAY['kills', 'opponents', 'time', 'firstBlood'] AND cardinality(tie_breakers) <= 4);

-- Duración de una mesa en milisegundos, como podDuration en src/domain/timing.ts.
CREATE OR REPLACE FUNCTION event_internal.table_milliseconds(started timestamptz, finished timestamptz) RETURNS numeric
    LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  select greatest(0, extract(epoch from
    date_trunc('milliseconds', finished) - date_trunc('milliseconds', started)) * 1000)
  where started is not null and finished is not null;
$$;
REVOKE ALL ON FUNCTION event_internal.table_milliseconds(timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;

-- Lo que decide un empate, en el orden elegido y para ordenar de mayor a menor: las listas se
-- comparan valor por valor. Es el mismo cálculo de compareStandings en src/domain/scoring.ts;
-- si cambia uno, cambia el otro. El tiempo se compara en segundos enteros, como se muestra, y
-- quien no ganó ninguna mesa con tiempo queda de último.
CREATE OR REPLACE FUNCTION event_internal.tie_key(
  tie_breakers text[], kills integer, strength numeric, win_time numeric, first_bloods integer
) RETURNS numeric[]
    LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  select coalesce(array_agg(case item
    when 'kills' then kills
    when 'opponents' then strength
    when 'time' then coalesce(-floor(win_time / 1000), -1e12)
    when 'firstBlood' then first_bloods
  end order by place), '{}'::numeric[])
  from unnest(tie_breakers) with ordinality as chosen(item, place);
$$;
REVOKE ALL ON FUNCTION event_internal.tie_key(text[], integer, numeric, numeric, integer) FROM PUBLIC, anon, authenticated;

-- El torneo de cada fecha nace con el desempate del evento.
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
    tracks_win_method, win_methods, max_bracket, rule_tags, tie_breakers
  ) values (
    e.id, today, (today + e.start_time) at time zone e.time_zone, edition, e.owner_id, title,
    e.information, e.format, e.planned_rounds, e.max_players, e.max_tables, 'activo',
    e.visibility = 'public', e.tracks_kills, e.tracks_first_blood, e.tracks_win_method,
    e.win_methods, e.max_bracket, e.rule_tags, e.tie_breakers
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

-- Una versión anterior de la app no envía el desempate: entonces se conserva el que tenía.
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
    tie_breakers, venue_id, price, visibility, status, naming, language, companion_url,
    starts_on, start_time, time_zone, frequency, weekdays, ends_on, target
  ) values (
    coalesce(requested_id, gen_random_uuid()), account, btrim(payload->>'name'),
    payload->>'information', btrim(payload->>'format'), (payload->>'plannedRounds')::integer,
    (payload->>'maxPlayers')::integer, (payload->>'maxTables')::integer,
    (payload->>'tracksKills')::boolean, (payload->>'tracksFirstBlood')::boolean,
    (payload->>'tracksWinMethod')::boolean, array(select jsonb_array_elements_text(payload->'winMethods')),
    (payload->>'maxBracket')::smallint, array(select jsonb_array_elements_text(payload->'ruleTags')),
    case when jsonb_typeof(payload->'tieBreakers') = 'array'
      then array(select jsonb_array_elements_text(payload->'tieBreakers'))
      else ARRAY['kills', 'opponents'] end,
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
    tie_breakers = case when jsonb_typeof(payload->'tieBreakers') = 'array'
      then excluded.tie_breakers else events.tie_breakers end,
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
    'maxBracket', e.max_bracket, 'ruleTags', e.rule_tags, 'tieBreakers', e.tie_breakers,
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
    'imagePath', t.image_path, 'winnersImagePath', t.winners_image_path,
    'eventImagePath', (select e.image_path from public.events e where e.id = t.event_id),
    'companionUrl', t.companion_url,
    'eventCompanionUrl', (select e.companion_url from public.events e where e.id = t.event_id),
    'tracksKills', t.tracks_kills, 'tracksFirstBlood', t.tracks_first_blood,
    'tracksWinMethod', t.tracks_win_method, 'winMethods', to_jsonb(t.win_methods),
    'maxBracket', t.max_bracket, 'ruleTags', to_jsonb(t.rule_tags),
    'tieBreakers', to_jsonb(t.tie_breakers),
    'players', coalesce((select jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.name, 'active', p.is_active, 'tieBreaker', p.tie_breaker,
      'avatarUrl', p.avatar_url,
      -- Un identificador por evento sin exponer el UUID de la cuenta.
      'profileId', case when with_identity and p.profile_id is not null then
        encode(sha256(uuid_send(t.event_id) || uuid_send(p.profile_id)), 'hex') end,
      -- Con sesión: tiene cuenta de jugador, así que su nombre abre su ficha.
      'hasAccount', auth.uid() is not null and p.profile_id is not null
        and public.is_active_player(p.profile_id),
      'deck', case when p.deck_name is null then null else jsonb_build_object(
        'name', p.deck_name, 'url', p.deck_url, 'commander', p.deck_commander,
        'commanderImage', p.deck_commander_image, 'colors', p.deck_colors
      ) end
    ) order by p.name) from players p where p.tournament_id = t.id), '[]'::jsonb),
    'rounds', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'number', r.number, 'status', r.status, 'seed', r.seed, 'startedAt', r.started_at, 'endedAt', r.ended_at, 'pods', coalesce((select jsonb_agg(jsonb_build_object('id', po.id, 'number', po.number, 'finishedAt', po.finished_at, 'playerIds', coalesce((select jsonb_agg(pp.player_id order by pp.player_id) from pod_players pp where pp.pod_id = po.id), '[]'::jsonb), 'results', coalesce((select jsonb_agg(jsonb_build_object('playerId', pr.player_id, 'points', pr.points, 'kills', pr.kills, 'firstBlood', pr.first_blood, 'outcome', pr.outcome, 'winMethod', pr.win_method) order by pr.player_id) from pod_results pr where pr.pod_id = po.id), '[]'::jsonb)) order by po.number) from pods po where po.round_id = r.id), '[]'::jsonb)) order by r.number) from rounds r where r.tournament_id = t.id), '[]'::jsonb),
    'createdAt', t.created_at
  );
$$;
REVOKE ALL ON FUNCTION event_internal.tournament_snapshot(public.tournaments, boolean) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.save_tournament_snapshot(snapshot jsonb) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
declare
  target_tournament_id uuid := (snapshot->>'id')::uuid;
begin
  if not public.is_tournament_owner(target_tournament_id) then
    raise exception 'Not authorized to update this tournament';
  end if;

  update public.tournaments t
  set name = snapshot->>'name',
      format = snapshot->>'format',
      information = left(coalesce(snapshot->>'information', ''), 2000),
      planned_rounds = (snapshot->>'plannedRounds')::integer,
      status = (snapshot->>'status')::public.tournament_status,
      is_public = coalesce((snapshot->>'isPublic')::boolean, true),
      max_players = coalesce((snapshot->>'maxPlayers')::integer, t.max_players),
      max_tables = coalesce((snapshot->>'maxTables')::integer, t.max_tables),
      tracks_kills = coalesce((snapshot->>'tracksKills')::boolean, true),
      tracks_first_blood = coalesce((snapshot->>'tracksFirstBlood')::boolean, false),
      tracks_win_method = coalesce((snapshot->>'tracksWinMethod')::boolean, t.tracks_win_method),
      win_methods = coalesce(
        (select array_agg(item) from jsonb_array_elements_text(snapshot->'winMethods') item),
        t.win_methods
      ),
      -- maxBracket: null quita el límite; si la clave no viene, se conserva el valor.
      max_bracket = case
        when snapshot ? 'maxBracket' then nullif(snapshot->>'maxBracket', '')::smallint
        else t.max_bracket
      end,
      rule_tags = case
        when jsonb_typeof(snapshot->'ruleTags') = 'array' then coalesce(
          (select array_agg(item) from jsonb_array_elements_text(snapshot->'ruleTags') item),
          '{}'::text[]
        )
        else t.rule_tags
      end,
      tie_breakers = case
        when jsonb_typeof(snapshot->'tieBreakers') = 'array'
          then array(select jsonb_array_elements_text(snapshot->'tieBreakers'))
        else t.tie_breakers
      end
  where t.id = target_tournament_id;

  delete from public.rounds r
  where r.tournament_id = target_tournament_id
    and not exists (select 1 from jsonb_array_elements(coalesce(snapshot->'rounds', '[]'::jsonb)) item where (item->>'id')::uuid = r.id);

  delete from public.players p
  where p.tournament_id = target_tournament_id
    and not exists (select 1 from jsonb_array_elements(coalesce(snapshot->'players', '[]'::jsonb)) item where (item->>'id')::uuid = p.id);

  insert into public.players (id, tournament_id, name, is_active, tie_breaker)
  select (item->>'id')::uuid, target_tournament_id, item->>'name', coalesce((item->>'active')::boolean, true), coalesce((item->>'tieBreaker')::integer, 0)
  from jsonb_array_elements(coalesce(snapshot->'players', '[]'::jsonb)) item
  on conflict (id) do update set name = excluded.name, is_active = excluded.is_active, tie_breaker = excluded.tie_breaker;

  insert into public.rounds (id, tournament_id, number, status, seed, started_at, ended_at)
  select (item->>'id')::uuid, target_tournament_id, (item->>'number')::integer, (item->>'status')::public.round_status, (item->>'seed')::bigint,
         nullif(item->>'startedAt', '')::timestamptz, nullif(item->>'endedAt', '')::timestamptz
  from jsonb_array_elements(coalesce(snapshot->'rounds', '[]'::jsonb)) item
  on conflict (id) do update set number = excluded.number, status = excluded.status, seed = excluded.seed, started_at = excluded.started_at, ended_at = excluded.ended_at;

  insert into public.pods (id, round_id, number, result_type, notes)
  select (pod->>'id')::uuid, (round->>'id')::uuid, (pod->>'number')::integer, null, nullif(pod->>'notes', '')
  from jsonb_array_elements(coalesce(snapshot->'rounds', '[]'::jsonb)) round
  cross join lateral jsonb_array_elements(coalesce(round->'pods', '[]'::jsonb)) pod
  on conflict (id) do update set number = excluded.number, result_type = null, notes = excluded.notes;

  delete from public.pod_players pp
  where pp.pod_id in (select (pod->>'id')::uuid from jsonb_array_elements(coalesce(snapshot->'rounds', '[]'::jsonb)) round cross join lateral jsonb_array_elements(coalesce(round->'pods', '[]'::jsonb)) pod);

  insert into public.pod_players (pod_id, player_id)
  select (pod->>'id')::uuid, player_id::uuid
  from jsonb_array_elements(coalesce(snapshot->'rounds', '[]'::jsonb)) round
  cross join lateral jsonb_array_elements(coalesce(round->'pods', '[]'::jsonb)) pod
  cross join lateral jsonb_array_elements_text(coalesce(pod->'playerIds', '[]'::jsonb)) player_id;

  delete from public.pod_results pr
  where pr.pod_id in (select (pod->>'id')::uuid from jsonb_array_elements(coalesce(snapshot->'rounds', '[]'::jsonb)) round cross join lateral jsonb_array_elements(coalesce(round->'pods', '[]'::jsonb)) pod);

  insert into public.pod_results (pod_id, player_id, position, kills, first_blood, is_dead, points, outcome, win_method)
  select (pod->>'id')::uuid, (result->>'playerId')::uuid, null, coalesce((result->>'kills')::integer, 0),
         coalesce((result->>'firstBlood')::boolean, false), false, (result->>'points')::integer,
         nullif(result->>'outcome', '')::public.pod_result_outcome,
         nullif(result->>'winMethod', '')
  from jsonb_array_elements(coalesce(snapshot->'rounds', '[]'::jsonb)) round
  cross join lateral jsonb_array_elements(coalesce(round->'pods', '[]'::jsonb)) pod
  cross join lateral jsonb_array_elements(coalesce(pod->'results', '[]'::jsonb)) result;
end;
$$;

CREATE OR REPLACE FUNCTION public.get_my_events() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', e.id, 'name', e.name, 'format', e.format,
    'status', e.status, 'endsOn', e.ends_on, 'timeZone', e.time_zone, 'target', e.target,
    'tieBreakers', e.tie_breakers,
    'me', encode(sha256(uuid_send(e.id) || uuid_send(auth.uid())), 'hex'),
    'tournaments', (
      select jsonb_agg(event_internal.tournament_snapshot(t, true) order by t.event_date)
      from public.tournaments t where t.event_id = e.id and t.status = 'finalizado'
    )
  ) order by mine.latest desc, e.id), '[]'::jsonb)
  from (
    select t.event_id, max(t.event_date) as latest
    from public.players p join public.tournaments t on t.id = p.tournament_id
    where p.profile_id = auth.uid() and t.event_id is not null and t.status = 'finalizado'
    group by t.event_id
    order by latest desc, t.event_id
    limit 20
  ) mine
  join public.events e on e.id = mine.event_id;
$$;
REVOKE ALL ON FUNCTION public.get_my_events() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_events() TO authenticated;

-- Los puestos del historial y de los perfiles usan el desempate de cada torneo.
CREATE OR REPLACE FUNCTION public.get_my_player_statistics() RETURNS TABLE(tournaments_played integer, rounds_played integer, wins integer, losses integer, draws integer, points integer, kills integer, podiums integer)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
#variable_conflict use_column
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role::text = 'player') then
    raise exception 'Only player accounts can view player statistics';
  end if;

  return query
    with linked_entries as (
      select p.id as player_id, p.tournament_id from public.players p where p.profile_id = auth.uid()
    ),
    linked_tournaments as (select distinct tournament_id from linked_entries),
    complete_pods as (
      select pod.id as pod_id
      from public.pods pod
      join public.rounds round on round.id = pod.round_id
      join linked_tournaments linked on linked.tournament_id = round.tournament_id
      where (select count(*) from public.pod_players seat where seat.pod_id = pod.id)
        = (select count(*) from public.pod_results result where result.pod_id = pod.id and result.outcome is not null)
    ),
    all_totals as (
      select p.tournament_id, p.id as player_id,
        count(pr.pod_id)::integer as rounds_played,
        count(*) filter (where pr.outcome = 'win' and cp.pod_id is not null)::integer as wins,
        count(*) filter (where pr.outcome = 'loss' and cp.pod_id is not null)::integer as losses,
        count(*) filter (where pr.outcome = 'draw' and cp.pod_id is not null)::integer as draws,
        coalesce(sum(pr.points), 0)::integer as points,
        coalesce(sum(case when tournament.tracks_kills then pr.kills else 0 end), 0)::integer as kills,
        coalesce(sum(case when tournament.tracks_first_blood and pr.first_blood then 1 else 0 end), 0)::integer as first_bloods,
        avg(event_internal.table_milliseconds(round.started_at, pod.finished_at))
          filter (where pr.outcome = 'win' and cp.pod_id is not null) as win_time,
        tournament.tie_breakers
      from public.players p
      join linked_tournaments linked on linked.tournament_id = p.tournament_id
      join public.tournaments tournament on tournament.id = p.tournament_id
      left join public.pod_results pr on pr.player_id = p.id
      left join complete_pods cp on cp.pod_id = pr.pod_id
      left join public.pods pod on pod.id = pr.pod_id
      left join public.rounds round on round.id = pod.round_id
      group by p.tournament_id, p.id, tournament.tracks_kills, tournament.tie_breakers
    ),
    opponent_strength as (
      select own.tournament_id, own.player_id, coalesce(avg(opponent.points), 0) as value
      from all_totals own
      left join public.pod_results own_result on own_result.player_id = own.player_id
      left join public.pod_results opponent_result on opponent_result.pod_id = own_result.pod_id and opponent_result.player_id <> own.player_id
      left join all_totals opponent on opponent.tournament_id = own.tournament_id and opponent.player_id = opponent_result.player_id
      group by own.tournament_id, own.player_id
    ),
    finished_ranks as (
      select totals.tournament_id, totals.player_id,
        rank() over (partition by totals.tournament_id order by totals.points desc, totals.wins desc, totals.draws desc, totals.losses asc,
          case when totals.wins + totals.losses + totals.draws > 0 then (totals.wins + totals.draws * 0.5) / (totals.wins + totals.losses + totals.draws) else 0 end desc,
          event_internal.tie_key(totals.tie_breakers, totals.kills, strength.value,
            totals.win_time, totals.first_bloods) desc) as position
      from all_totals totals
      join public.tournaments tournament on tournament.id = totals.tournament_id
      join opponent_strength strength on strength.tournament_id = totals.tournament_id and strength.player_id = totals.player_id
      where tournament.status = 'finalizado' or (select count(*) from public.rounds round where round.tournament_id = tournament.id and round.status = 'completada') >= tournament.planned_rounds
    )
    select count(entry.player_id)::integer, coalesce(sum(totals.rounds_played), 0)::integer,
      coalesce(sum(totals.wins), 0)::integer, coalesce(sum(totals.losses), 0)::integer,
      coalesce(sum(totals.draws), 0)::integer, coalesce(sum(totals.points), 0)::integer,
      coalesce(sum(totals.kills), 0)::integer, (count(rank.position) filter (where rank.position <= 3))::integer
    from linked_entries entry
    left join all_totals totals on totals.tournament_id = entry.tournament_id and totals.player_id = entry.player_id
    left join finished_ranks rank on rank.tournament_id = entry.tournament_id and rank.player_id = entry.player_id;
end;
$$;

CREATE OR REPLACE FUNCTION public.get_my_player_tournament_results() RETURNS TABLE(tournament_id uuid, name text, format text, public_slug text, created_at timestamp with time zone, player_count integer, "position" integer, is_final boolean, rounds_played integer, wins integer, losses integer, draws integer, points integer, kills integer)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
#variable_conflict use_column
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role::text = 'player') then
    raise exception 'Only player accounts can view player statistics';
  end if;

  return query
    with linked_entries as (
      select p.id as player_id, p.tournament_id from public.players p where p.profile_id = auth.uid()
    ),
    linked_tournaments as (select distinct tournament_id from linked_entries),
    complete_pods as (
      select pod.id as pod_id
      from public.pods pod
      join public.rounds round on round.id = pod.round_id
      join linked_tournaments linked on linked.tournament_id = round.tournament_id
      where (select count(*) from public.pod_players seat where seat.pod_id = pod.id)
        = (select count(*) from public.pod_results result where result.pod_id = pod.id and result.outcome is not null)
    ),
    all_totals as (
      select p.tournament_id, p.id as player_id,
        count(pr.pod_id)::integer as rounds_played,
        count(*) filter (where pr.outcome = 'win' and cp.pod_id is not null)::integer as wins,
        count(*) filter (where pr.outcome = 'loss' and cp.pod_id is not null)::integer as losses,
        count(*) filter (where pr.outcome = 'draw' and cp.pod_id is not null)::integer as draws,
        coalesce(sum(pr.points), 0)::integer as points,
        coalesce(sum(case when tournament.tracks_kills then pr.kills else 0 end), 0)::integer as kills,
        coalesce(sum(case when tournament.tracks_first_blood and pr.first_blood then 1 else 0 end), 0)::integer as first_bloods,
        avg(event_internal.table_milliseconds(round.started_at, pod.finished_at))
          filter (where pr.outcome = 'win' and cp.pod_id is not null) as win_time,
        tournament.tie_breakers
      from public.players p
      join linked_tournaments linked on linked.tournament_id = p.tournament_id
      join public.tournaments tournament on tournament.id = p.tournament_id
      left join public.pod_results pr on pr.player_id = p.id
      left join complete_pods cp on cp.pod_id = pr.pod_id
      left join public.pods pod on pod.id = pr.pod_id
      left join public.rounds round on round.id = pod.round_id
      group by p.tournament_id, p.id, tournament.tracks_kills, tournament.tie_breakers
    ),
    opponent_strength as (
      select own.tournament_id, own.player_id, coalesce(avg(opponent.points), 0) as value
      from all_totals own
      left join public.pod_results own_result on own_result.player_id = own.player_id
      left join public.pod_results opponent_result on opponent_result.pod_id = own_result.pod_id and opponent_result.player_id <> own.player_id
      left join all_totals opponent on opponent.tournament_id = own.tournament_id and opponent.player_id = opponent_result.player_id
      group by own.tournament_id, own.player_id
    ),
    ranks as (
      select totals.tournament_id, totals.player_id,
        (rank() over (partition by totals.tournament_id order by totals.points desc, totals.wins desc, totals.draws desc, totals.losses asc,
          case when totals.wins + totals.losses + totals.draws > 0 then (totals.wins + totals.draws * 0.5) / (totals.wins + totals.losses + totals.draws) else 0 end desc,
          event_internal.tie_key(totals.tie_breakers, totals.kills, strength.value,
            totals.win_time, totals.first_bloods) desc))::integer as position,
        (count(*) over (partition by totals.tournament_id))::integer as player_count
      from all_totals totals
      join opponent_strength strength on strength.tournament_id = totals.tournament_id and strength.player_id = totals.player_id
    )
    select tournament.id, tournament.name, tournament.format, tournament.public_slug, tournament.created_at,
      rank.player_count, rank.position,
      (tournament.status = 'finalizado' or (select count(*) from public.rounds round where round.tournament_id = tournament.id and round.status = 'completada') >= tournament.planned_rounds),
      totals.rounds_played, totals.wins, totals.losses, totals.draws, totals.points, totals.kills
    from linked_entries entry
    join public.tournaments tournament on tournament.id = entry.tournament_id
    join all_totals totals on totals.tournament_id = entry.tournament_id and totals.player_id = entry.player_id
    join ranks rank on rank.tournament_id = entry.tournament_id and rank.player_id = entry.player_id
    order by tournament.created_at desc;
end;
$$;

CREATE OR REPLACE FUNCTION public.get_public_profile(p_nickname text) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  with target as (
    select profile.id, profile.nickname, profile.avatar_url, profile.created_at
    from public.profiles profile
    where lower(profile.nickname) = lower(trim(p_nickname))
      and public.is_active_player(profile.id)
      and (
        profile.id = auth.uid()
        or profile.profile_visibility = 'public'
        or (profile.profile_visibility = 'friends'
          and public.friend_relation(auth.uid(), profile.id) = 'friends')
      )
  ),
  -- Solo inscripciones en torneos públicos.
  linked_entries as (
    select player.id as player_id, player.tournament_id, player.deck_name, player.deck_url,
      player.deck_commander, player.deck_commander_image, player.deck_colors
    from public.players player
    join target on target.id = player.profile_id
    join public.tournaments tournament on tournament.id = player.tournament_id
    where tournament.is_public
  ),
  linked_tournaments as (select distinct tournament_id from linked_entries),
  complete_pods as (
    select pod.id as pod_id
    from public.pods pod
    join public.rounds round on round.id = pod.round_id
    join linked_tournaments linked on linked.tournament_id = round.tournament_id
    where (select count(*) from public.pod_players seat where seat.pod_id = pod.id)
      = (select count(*) from public.pod_results result where result.pod_id = pod.id and result.outcome is not null)
  ),
  all_totals as (
    select p.tournament_id, p.id as player_id,
      count(pr.pod_id)::integer as rounds_played,
      count(*) filter (where pr.outcome = 'win' and cp.pod_id is not null)::integer as wins,
      count(*) filter (where pr.outcome = 'loss' and cp.pod_id is not null)::integer as losses,
      count(*) filter (where pr.outcome = 'draw' and cp.pod_id is not null)::integer as draws,
      coalesce(sum(pr.points), 0)::integer as points,
      coalesce(sum(case when tournament.tracks_kills then pr.kills else 0 end), 0)::integer as kills,
      coalesce(sum(case when tournament.tracks_first_blood and pr.first_blood then 1 else 0 end), 0)::integer as first_bloods,
      avg(event_internal.table_milliseconds(round.started_at, pod.finished_at))
        filter (where pr.outcome = 'win' and cp.pod_id is not null) as win_time,
      tournament.tie_breakers
    from public.players p
    join linked_tournaments linked on linked.tournament_id = p.tournament_id
    join public.tournaments tournament on tournament.id = p.tournament_id
    left join public.pod_results pr on pr.player_id = p.id
    left join complete_pods cp on cp.pod_id = pr.pod_id
    left join public.pods pod on pod.id = pr.pod_id
    left join public.rounds round on round.id = pod.round_id
    group by p.tournament_id, p.id, tournament.tracks_kills, tournament.tie_breakers
  ),
  opponent_strength as (
    select own.tournament_id, own.player_id, coalesce(avg(opponent.points), 0) as value
    from all_totals own
    left join public.pod_results own_result on own_result.player_id = own.player_id
    left join public.pod_results opponent_result on opponent_result.pod_id = own_result.pod_id and opponent_result.player_id <> own.player_id
    left join all_totals opponent on opponent.tournament_id = own.tournament_id and opponent.player_id = opponent_result.player_id
    group by own.tournament_id, own.player_id
  ),
  ranks as (
    select totals.tournament_id, totals.player_id,
      (rank() over (partition by totals.tournament_id order by totals.points desc, totals.wins desc, totals.draws desc, totals.losses asc,
        case when totals.wins + totals.losses + totals.draws > 0 then (totals.wins + totals.draws * 0.5) / (totals.wins + totals.losses + totals.draws) else 0 end desc,
        event_internal.tie_key(totals.tie_breakers, totals.kills, strength.value,
          totals.win_time, totals.first_bloods) desc))::integer as position,
      (count(*) over (partition by totals.tournament_id))::integer as player_count
    from all_totals totals
    join opponent_strength strength on strength.tournament_id = totals.tournament_id and strength.player_id = totals.player_id
  ),
  history as (
    select tournament.id, tournament.name, tournament.format, tournament.public_slug, tournament.created_at,
      standing.player_count, standing.position,
      (tournament.status = 'finalizado' or (select count(*) from public.rounds round where round.tournament_id = tournament.id and round.status = 'completada') >= tournament.planned_rounds) as is_final,
      totals.rounds_played, totals.wins, totals.losses, totals.draws, totals.points, totals.kills,
      entry.deck_name, entry.deck_url, entry.deck_commander, entry.deck_commander_image, entry.deck_colors
    from linked_entries entry
    join public.tournaments tournament on tournament.id = entry.tournament_id
    join all_totals totals on totals.tournament_id = entry.tournament_id and totals.player_id = entry.player_id
    join ranks standing on standing.tournament_id = entry.tournament_id and standing.player_id = entry.player_id
  ),
  recent as (
    select tournament.name as tournament_name, round.number as round_number, result.outcome::text as outcome,
      result.points, case when tournament.tracks_kills then result.kills else 0 end as kills,
      coalesce(round.ended_at, round.started_at, tournament.created_at) as played_at
    from linked_entries entry
    join public.pod_results result on result.player_id = entry.player_id
    join public.pods pod on pod.id = result.pod_id
    join public.rounds round on round.id = pod.round_id
    join public.tournaments tournament on tournament.id = round.tournament_id
    where result.outcome is not null
    order by played_at desc, round.number desc
    limit 5
  ),
  won_tables as (
    select result.win_method, tournament.tracks_win_method, tournament.win_methods,
      table_round.status as round_status,
      case
        when table_pod.finished_at is not null
          and table_round.started_at is not null
          and table_pod.finished_at >= table_round.started_at
        then extract(epoch from (table_pod.finished_at - table_round.started_at))
      end as seconds,
      (select count(*) from public.pod_players seat where seat.pod_id = table_pod.id)
        = (select count(*) from public.pod_results other where other.pod_id = table_pod.id and other.outcome is not null)
        as complete
    from linked_entries entry
    join public.pod_results result on result.player_id = entry.player_id and result.outcome = 'win'
    join public.pods table_pod on table_pod.id = result.pod_id
    join public.rounds table_round on table_round.id = table_pod.round_id
    join public.tournaments tournament on tournament.id = table_round.tournament_id
  ),
  method_counts as (
    select win_method, count(*)::integer as wins, round(avg(seconds))::integer as average_seconds
    from won_tables
    where tracks_win_method
      and win_method is not null
      and win_method = any (win_methods)
      and round_status = 'completada'
    group by win_method
  )
  select jsonb_build_object(
    'nickname', target.nickname,
    'avatarUrl', target.avatar_url,
    'memberSince', target.created_at,
    'history', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', h.id, 'name', h.name, 'format', h.format, 'publicSlug', h.public_slug,
        'createdAt', h.created_at, 'playerCount', h.player_count, 'position', h.position,
        'isFinal', h.is_final, 'roundsPlayed', h.rounds_played, 'wins', h.wins,
        'losses', h.losses, 'draws', h.draws, 'points', h.points, 'kills', h.kills,
        'deck', case when h.deck_name is null then null else jsonb_build_object(
          'name', h.deck_name, 'url', h.deck_url, 'commander', h.deck_commander,
          'commanderImage', h.deck_commander_image, 'colors', h.deck_colors
        ) end
      ) order by h.created_at desc)
      from history h
    ), '[]'::jsonb),
    'recent', coalesce((
      select jsonb_agg(jsonb_build_object(
        'tournamentName', r.tournament_name, 'roundNumber', r.round_number,
        'outcome', r.outcome, 'points', r.points, 'kills', r.kills
      ) order by r.played_at desc, r.round_number desc)
      from recent r
    ), '[]'::jsonb),
    'winTimes', (
      select jsonb_build_object(
        'timedWins', count(*),
        'averageSeconds', round(avg(w.seconds)),
        'fastestSeconds', round(min(w.seconds))
      )
      from won_tables w
      where w.complete and w.seconds is not null
    ),
    'winMethods', coalesce((
      select jsonb_agg(jsonb_build_object(
        'method', m.win_method, 'wins', m.wins, 'averageSeconds', m.average_seconds
      ))
      from method_counts m
    ), '[]'::jsonb),
    'decks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', d.name, 'url', d.url, 'commander', d.commander_name,
        'commanderImage', d.commander_image, 'colors', d.color_identity
      ) order by d.created_at desc)
      from public.decks d where d.profile_id = target.id
    ), '[]'::jsonb)
  )
  from target;
$$;
REVOKE ALL ON FUNCTION public.get_public_profile(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_profile(text) TO anon, authenticated, service_role;

COMMIT;
