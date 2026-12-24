-- Eventos recurrentes y jornadas (docs/decisions/0012-eventos.md).
-- Sobre el esquema del 2026-10-29 y las migraciones posteriores en orden hasta
-- 20261201120000. Usamos pg_cron (20261102150000), mazos (20261102170000),
-- reglas de partida (20261117120000), borrado (20261127120000), forma de
-- victoria (20261128120000) y reglas del torneo (20261128140000).

CREATE TABLE IF NOT EXISTS public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
  information text NOT NULL CHECK (char_length(information) <= 2000),
  format text NOT NULL CHECK (char_length(btrim(format)) BETWEEN 1 AND 50),
  planned_rounds integer NOT NULL CHECK (planned_rounds BETWEEN 1 AND 15),
  max_players integer NOT NULL CHECK (max_players BETWEEN 3 AND 256),
  max_tables integer NOT NULL CHECK (max_tables BETWEEN 1 AND 64),
  tracks_kills boolean NOT NULL,
  tracks_first_blood boolean NOT NULL,
  tracks_win_method boolean NOT NULL,
  win_methods text[] NOT NULL CHECK (cardinality(win_methods) >= 1 AND
    win_methods <@ ARRAY['combat','commanderDamage','noncombat','combo','poison','alternate','concession']),
  max_bracket smallint CHECK (max_bracket BETWEEN 1 AND 5),
  rule_tags text[] NOT NULL CHECK (rule_tags <@ ARRAY['proxies','banlist','mulligan']),
  venue text NOT NULL CHECK (char_length(btrim(venue)) BETWEEN 1 AND 120),
  province text NOT NULL CHECK (char_length(btrim(province)) BETWEEN 1 AND 80),
  canton text NOT NULL CHECK (char_length(btrim(canton)) BETWEEN 1 AND 80),
  address text NOT NULL CHECK (char_length(address) <= 300),
  latitude double precision CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision CHECK (longitude BETWEEN -180 AND 180),
  price text NOT NULL CHECK (char_length(price) <= 50),
  visibility text NOT NULL CHECK (visibility IN ('public','unlisted','private')),
  status text NOT NULL CHECK (status IN ('active','paused','ended')),
  starts_on date NOT NULL CHECK (isfinite(starts_on)),
  start_time time NOT NULL CHECK (start_time < time '24:00' AND extract(second FROM start_time) = 0),
  time_zone text NOT NULL,
  frequency text NOT NULL CHECK (frequency IN ('weekly','biweekly','monthly')),
  weekdays integer[] NOT NULL CHECK (weekdays <@ ARRAY[0,1,2,3,4,5,6] AND cardinality(weekdays) <= 7),
  ends_on date CHECK (isfinite(ends_on) AND ends_on >= starts_on),
  target integer CHECK (target BETWEEN 1 AND 500),
  CHECK (max_players BETWEEN 3 * max_tables AND 5 * max_tables),
  CHECK ((latitude IS NULL) = (longitude IS NULL)),
  CHECK (ends_on IS NULL OR target IS NULL),
  CHECK ((frequency = 'monthly') = (cardinality(weekdays) = 0))
);
CREATE INDEX IF NOT EXISTS events_owner_idx ON public.events(owner_id);

-- La excepción sobrevive al cierre de una inscripción sin partida. Evita
-- recrearla y conserva los inscritos como cifra, sin guardar identidades.
CREATE TABLE IF NOT EXISTS public.event_exceptions (
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  event_date date NOT NULL,
  status text NOT NULL CHECK (status IN ('cancelled','missed')),
  players integer NOT NULL DEFAULT 0 CHECK (players >= 0),
  PRIMARY KEY (event_id, event_date)
);

ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_exceptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.events, public.event_exceptions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.events, public.event_exceptions TO authenticated;
DROP POLICY IF EXISTS "organizer read own events" ON public.events;
CREATE POLICY "organizer read own events" ON public.events FOR SELECT TO authenticated
  USING (owner_id = auth.uid() AND public.is_organizer());
DROP POLICY IF EXISTS "organizer read own exceptions" ON public.event_exceptions;
CREATE POLICY "organizer read own exceptions" ON public.event_exceptions FOR SELECT TO authenticated
  USING (EXISTS (SELECT FROM public.events e WHERE e.id = event_id));

ALTER TABLE public.tournaments
  ADD COLUMN IF NOT EXISTS event_id uuid REFERENCES public.events(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS event_date date,
  ADD COLUMN IF NOT EXISTS event_starts_at timestamptz;
ALTER TABLE public.tournaments DROP CONSTRAINT IF EXISTS tournaments_event_fields;
ALTER TABLE public.tournaments ADD CONSTRAINT tournaments_event_fields CHECK (
  num_nonnulls(event_id, event_date, event_starts_at) IN (0, 3)
);
CREATE UNIQUE INDEX IF NOT EXISTS tournaments_event_date_key
  ON public.tournaments(event_id, event_date) WHERE event_id IS NOT NULL;

-- Solo la generación interna puede crear jornadas. El cliente normal conserva
-- su política anterior para los torneos independientes.
ALTER POLICY "organizer create tournaments" ON public.tournaments
  WITH CHECK (owner_id = auth.uid() AND public.is_organizer() AND event_id IS NULL);

CREATE OR REPLACE FUNCTION public.enforce_tournament_limit() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if new.event_id is not null then return new; end if;
  perform 1 from public.profiles where id = new.owner_id for update;
  if (select count(*) from public.tournaments where owner_id = new.owner_id and event_id is null) >= 10 then
    raise exception 'Solo puedes tener un máximo de 10 torneos.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
REVOKE ALL ON FUNCTION public.enforce_tournament_limit() FROM PUBLIC, anon, authenticated;

-- El esquema auxiliar queda fuera de PostgREST. Todos los accesos a eventos
-- para otros jugadores pasan por las RPC explícitas al final de la migración.
CREATE SCHEMA IF NOT EXISTS event_internal;
REVOKE ALL ON SCHEMA event_internal FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION event_internal.guard_tournament() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  series public.events%rowtype;
begin
  if tg_op = 'DELETE' then
    if old.event_id is null then return old; end if;
    select * into series from public.events where id = old.event_id;
    if not found or not exists (select from public.profiles where id = old.owner_id) then
      return old; -- Cascada al eliminar la cuenta dueña.
    end if;
    if series.status = 'ended' then
      insert into public.event_exceptions(event_id, event_date, status)
      values (old.event_id, old.event_date, 'cancelled') on conflict do nothing;
    elsif not exists (
      select from public.event_exceptions where event_id = old.event_id and event_date = old.event_date
    ) then
      raise exception 'event_tournament_locked';
    end if;
    return old;
  end if;

  if (new.event_id, new.event_date, new.event_starts_at)
      is distinct from (old.event_id, old.event_date, old.event_starts_at) then
    raise exception 'event_tournament_locked';
  end if;
  if old.event_id is null then return new; end if;
  select * into strict series from public.events where id = old.event_id;
  if new.owner_id <> old.owner_id or new.is_public <> (series.visibility = 'public') then
    raise exception 'event_tournament_locked';
  end if;
  if new.status = 'finalizado' and old.status <> 'finalizado' and not exists (
    select from public.rounds where tournament_id = new.id and (status <> 'borrador' or started_at is not null)
  ) then
    raise exception 'event_not_started';
  end if;
  return new;
end;
$$;
DROP TRIGGER IF EXISTS guard_event_tournament ON public.tournaments;
CREATE TRIGGER guard_event_tournament BEFORE UPDATE OR DELETE ON public.tournaments
  FOR EACH ROW EXECUTE FUNCTION event_internal.guard_tournament();

-- AFTER: el INSERT ... ON CONFLICT de save_tournament_snapshot no incluye
-- profile_id al preparar una actualización de una inscripción ya vinculada.
CREATE OR REPLACE FUNCTION event_internal.guard_player() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  if tg_op = 'UPDATE' and old.tournament_id <> new.tournament_id and exists (
    select from public.tournaments where id in (old.tournament_id, new.tournament_id) and event_id is not null
  ) then
    raise exception 'event_player_locked';
  end if;
  if new.profile_id is null and exists (
    select from public.tournaments where id = new.tournament_id and event_id is not null
  ) then
    -- El cierre de cuenta usa service_role o la cascada ON DELETE SET NULL.
    if tg_op = 'UPDATE' and old.profile_id is not null and
       (auth.role() = 'service_role' or not exists (select from public.profiles where id = old.profile_id)) then
      return new;
    end if;
    raise exception 'event_player_account_required';
  end if;
  return new;
end;
$$;
DROP TRIGGER IF EXISTS guard_event_player ON public.players;
CREATE TRIGGER guard_event_player AFTER INSERT OR UPDATE OF profile_id, tournament_id ON public.players
  FOR EACH ROW EXECUTE FUNCTION event_internal.guard_player();

-- Las claves externas de asientos y resultados apuntan a un jugador por id.
-- La inscripción debe corresponder a la misma jornada que la mesa. Tampoco
-- se puede trasladar una ronda o mesa de un torneo manual a una jornada.
CREATE OR REPLACE FUNCTION event_internal.guard_assignment() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  source_id uuid;
  target_id uuid;
begin
  if tg_table_name = 'rounds' then
    source_id := old.tournament_id;
    target_id := new.tournament_id;
  elsif tg_table_name = 'pods' then
    select tournament_id into source_id from public.rounds where id = old.round_id;
    select tournament_id into target_id from public.rounds where id = new.round_id;
  else
    select tournament_id into source_id from public.players where id = new.player_id;
    select r.tournament_id into target_id
    from public.rounds r join public.pods p on p.round_id = r.id where p.id = new.pod_id;
  end if;
  if source_id <> target_id and exists (
    select from public.tournaments where id in (source_id, target_id) and event_id is not null
  ) then raise exception 'event_player_locked'; end if;
  return new;
end;
$$;
DROP TRIGGER IF EXISTS guard_event_assignment ON public.rounds;
CREATE TRIGGER guard_event_assignment BEFORE UPDATE OF tournament_id ON public.rounds
  FOR EACH ROW EXECUTE FUNCTION event_internal.guard_assignment();
DROP TRIGGER IF EXISTS guard_event_assignment ON public.pods;
CREATE TRIGGER guard_event_assignment BEFORE UPDATE OF round_id ON public.pods
  FOR EACH ROW EXECUTE FUNCTION event_internal.guard_assignment();
DROP TRIGGER IF EXISTS guard_event_assignment ON public.pod_players;
CREATE TRIGGER guard_event_assignment BEFORE INSERT OR UPDATE OF player_id, pod_id ON public.pod_players
  FOR EACH ROW EXECUTE FUNCTION event_internal.guard_assignment();
DROP TRIGGER IF EXISTS guard_event_assignment ON public.pod_results;
CREATE TRIGGER guard_event_assignment BEFORE INSERT OR UPDATE OF player_id, pod_id ON public.pod_results
  FOR EACH ROW EXECUTE FUNCTION event_internal.guard_assignment();

-- Semanas ancladas en el lunes inicial, fechas mensuales sin trasladar el
-- día 29/30/31 a meses que no lo tengan. El calendario usa la zona de la sede.
CREATE OR REPLACE FUNCTION event_internal.scheduled(e public.events, d date) RETURNS boolean
    LANGUAGE sql IMMUTABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select d >= e.starts_on and (e.ends_on is null or d <= e.ends_on) and
    case when e.frequency = 'monthly' then extract(day from d) = extract(day from e.starts_on)
    else extract(dow from d)::integer = any(e.weekdays) and (
      e.frequency = 'weekly' or
      ((d - e.starts_on + extract(isodow from e.starts_on)::integer - 1) / 7) % 2 = 0
    ) end;
$$;

-- Con la serie bloqueada, serializa también contra inscripciones y rondas.
CREATE OR REPLACE FUNCTION event_internal.skip_day(series_id uuid, d date, reason text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  tid uuid;
begin
  select id into tid from public.tournaments
  where event_id = series_id and event_date = d for update;
  if tid is not null then
    perform 1 from public.rounds where tournament_id = tid for update;
    if exists (
      select from public.rounds
      where tournament_id = tid and (status <> 'borrador' or started_at is not null)
    ) then
      raise exception 'event_already_started';
    end if;
  end if;
  insert into public.event_exceptions(event_id, event_date, status, players)
  values (series_id, d, reason, (select count(*) from public.players where tournament_id = tid))
  on conflict do nothing;
  -- Solo se retira la inscripción vacía de partidas. Así las RPC históricas
  -- no cuentan ni un torneo ni un podio por una jornada que no se disputó.
  -- Eliminar borradores y sus asientos antes de la cascada sobre jugadores
  -- evita el RESTRICT de pod_players.player_id.
  delete from public.rounds where tournament_id = tid;
  delete from public.tournaments where id = tid;
end;
$$;

-- Reserva una plaza del objetivo por jornada ya creada. Una cancelación o una
-- fecha sin jugar la libera. La hora prevista se congela al generar la jornada.
CREATE OR REPLACE FUNCTION event_internal.generate_today(e public.events) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  today date := (now() at time zone e.time_zone)::date;
  tid uuid;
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

  insert into public.tournaments (
    event_id, event_date, event_starts_at, owner_id, name, information, format, planned_rounds,
    max_players, max_tables, status, is_public, tracks_kills, tracks_first_blood,
    tracks_win_method, win_methods, max_bracket, rule_tags
  ) values (
    e.id, today, (today + e.start_time) at time zone e.time_zone, e.owner_id, e.name,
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

CREATE OR REPLACE FUNCTION event_internal.process_events() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  e public.events%rowtype;
  d date;
begin
  -- La misma fila se bloquea en save_event y cancel_event_date. Una jornada
  -- pendiente caduca aunque se haya pausado o finalizado su evento.
  for e in
    select * from public.events s
    where (s.status = 'active' and event_internal.scheduled(s, (now() at time zone s.time_zone)::date)
      and not exists (
        select from public.tournaments t
        where t.event_id = s.id and t.event_date = (now() at time zone s.time_zone)::date
      ))
      or exists (
        select from public.tournaments t where t.event_id = s.id and t.status <> 'finalizado'
          and t.event_starts_at <= now() - interval '24 hours'
          and not exists (select from public.rounds r where r.tournament_id = t.id
                          and (r.status <> 'borrador' or r.started_at is not null))
      )
    order by s.id for update of s skip locked
  loop
    begin
      for d in
        select t.event_date from public.tournaments t
        where t.event_id = e.id and t.status <> 'finalizado'
          and t.event_starts_at <= now() - interval '24 hours'
          and not exists (select from public.rounds r where r.tournament_id = t.id
                          and (r.status <> 'borrador' or r.started_at is not null))
      loop
        perform event_internal.skip_day(e.id, d, 'missed');
      end loop;
      perform event_internal.generate_today(e);
    exception when others then
      raise warning 'event %: %', e.id, sqlerrm;
    end;
  end loop;
end;
$$;

CREATE OR REPLACE FUNCTION public.save_event(payload jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  account uuid := auth.uid();
  requested_id uuid := (payload->>'id')::uuid;
  series public.events%rowtype;
begin
  if not public.is_organizer() then raise exception 'event_forbidden'; end if;
  -- Serializar por perfil antes de contar eventos que aún admiten jornadas.
  perform 1 from public.profiles where id = account and suspended_at is null for update;
  if not found then raise exception 'event_forbidden'; end if;
  if requested_id is not null and not exists (
    select from public.events where id = requested_id and owner_id = account for update
  ) then raise exception 'event_forbidden'; end if;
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
    venue, province, canton, address, latitude, longitude, price, visibility, status,
    starts_on, start_time, time_zone, frequency, weekdays, ends_on, target
  ) values (
    coalesce(requested_id, gen_random_uuid()), account, btrim(payload->>'name'),
    payload->>'information', btrim(payload->>'format'), (payload->>'plannedRounds')::integer,
    (payload->>'maxPlayers')::integer, (payload->>'maxTables')::integer,
    (payload->>'tracksKills')::boolean, (payload->>'tracksFirstBlood')::boolean,
    (payload->>'tracksWinMethod')::boolean, array(select jsonb_array_elements_text(payload->'winMethods')),
    (payload->>'maxBracket')::smallint, array(select jsonb_array_elements_text(payload->'ruleTags')),
    btrim(payload->>'venue'), btrim(payload->>'province'), btrim(payload->>'canton'), payload->>'address',
    (payload->>'latitude')::double precision, (payload->>'longitude')::double precision,
    payload->>'price', payload->>'visibility', payload->>'status',
    (payload->>'startsOn')::date, (payload->>'startTime')::time, payload->>'timeZone',
    payload->>'frequency', array(select jsonb_array_elements_text(payload->'weekdays')::integer),
    (payload->>'endsOn')::date, (payload->>'target')::integer
  ) on conflict (id) do update set
    name = excluded.name, information = excluded.information, format = excluded.format,
    planned_rounds = excluded.planned_rounds, max_players = excluded.max_players,
    max_tables = excluded.max_tables, tracks_kills = excluded.tracks_kills,
    tracks_first_blood = excluded.tracks_first_blood, tracks_win_method = excluded.tracks_win_method,
    win_methods = excluded.win_methods, max_bracket = excluded.max_bracket, rule_tags = excluded.rule_tags,
    venue = excluded.venue, province = excluded.province, canton = excluded.canton,
    address = excluded.address, latitude = excluded.latitude, longitude = excluded.longitude,
    price = excluded.price, visibility = excluded.visibility, status = excluded.status,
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

CREATE OR REPLACE FUNCTION public.cancel_event_date(event_id uuid, event_date date) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  series public.events%rowtype;
begin
  select * into series from public.events s
  where s.id = $1 and s.owner_id = auth.uid() and public.is_organizer() for update;
  if not found then raise exception 'event_forbidden'; end if;
  if not exists (
    select from public.tournaments t where t.event_id = $1 and t.event_date = $2
  ) and not (
    isfinite($2) and $2 >= (now() at time zone series.time_zone)::date
    and event_internal.scheduled(series, $2)
  ) then raise exception 'event_dates'; end if;
  perform event_internal.skip_day(series.id, $2, 'cancelled');
end;
$$;
REVOKE ALL ON FUNCTION public.cancel_event_date(uuid,date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_event_date(uuid,date) TO authenticated;

-- Foto de torneo de 20261128140000 compartida por la vista pública y la
-- clasificación de la serie. Se omiten identificadores de cuentas y notas.
CREATE OR REPLACE FUNCTION event_internal.tournament_snapshot(t public.tournaments, with_identity boolean) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select jsonb_build_object(
    'id', t.id, 'name', t.name, 'format', t.format, 'information', t.information, 'plannedRounds', t.planned_rounds,
    'status', t.status, 'isPublic', t.is_public, 'publicSlug', t.public_slug,
    'maxPlayers', t.max_players, 'maxTables', t.max_tables,
    'eventId', t.event_id, 'eventDate', t.event_date, 'eventStartsAt', t.event_starts_at,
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

CREATE OR REPLACE FUNCTION public.get_public_tournament(slug text) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select event_internal.tournament_snapshot(t, false)
  from public.tournaments t
  where t.public_slug = slug and (
    t.is_public or (t.event_id is not null and (
      t.owner_id = auth.uid() or exists (
        select from public.players p where p.tournament_id = t.id and p.profile_id = auth.uid()
      )
    ))
  );
$$;
REVOKE ALL ON FUNCTION public.get_public_tournament(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_tournament(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION event_internal.summary(e public.events) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select jsonb_build_object(
    'id', e.id, 'name', e.name, 'information', e.information, 'format', e.format,
    'plannedRounds', e.planned_rounds, 'maxPlayers', e.max_players, 'maxTables', e.max_tables,
    'tracksKills', e.tracks_kills, 'tracksFirstBlood', e.tracks_first_blood,
    'tracksWinMethod', e.tracks_win_method, 'winMethods', e.win_methods,
    'maxBracket', e.max_bracket, 'ruleTags', e.rule_tags,
    'venue', e.venue, 'province', e.province, 'canton', e.canton, 'address', e.address,
    'latitude', e.latitude, 'longitude', e.longitude, 'price', e.price,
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
  ) from public.tournaments t where t.event_id = e.id;
$$;

CREATE OR REPLACE FUNCTION public.list_events() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select coalesce(jsonb_agg(event_internal.summary(e) order by e.name, e.id), '[]'::jsonb)
  from public.events e
  where (public.is_organizer() and e.owner_id = auth.uid())
    or (e.visibility = 'public' and exists (
      select from public.profiles owner_profile where owner_profile.id = e.owner_id
        and owner_profile.role_locked and owner_profile.role = 'organizer' and owner_profile.suspended_at is null
    ) and exists (
      select from public.profiles p where p.id = auth.uid() and p.role_locked and p.role = 'player'
    ));
$$;
REVOKE ALL ON FUNCTION public.list_events() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_events() TO authenticated;

-- Un enlace no listado da acceso al evento, sin publicarlo en el buscador.
-- No se devuelven códigos de inscripción, ni siquiera en el detalle.
CREATE OR REPLACE FUNCTION public.get_event(event_id uuid) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select event_internal.summary(e) || jsonb_build_object(
    'canManage', coalesce(e.owner_id = auth.uid() and public.is_organizer(), false),
    'tournaments', coalesce((
      select jsonb_agg(event_internal.tournament_snapshot(t, true) order by t.event_date)
      from public.tournaments t where t.event_id = e.id
    ), '[]'::jsonb)
  )
  from public.events e
  where e.id = $1 and (
    e.visibility in ('public', 'unlisted') or e.owner_id = auth.uid() or exists (
      select from public.tournaments t join public.players p on p.tournament_id = t.id
      where t.event_id = e.id and p.profile_id = auth.uid()
    )
  );
$$;
REVOKE ALL ON FUNCTION public.get_event(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_event(uuid) TO anon, authenticated, service_role;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA event_internal FROM PUBLIC, anon, authenticated;
SELECT cron.schedule('generate-event-tournaments', '*/5 * * * *', 'select event_internal.process_events()');
