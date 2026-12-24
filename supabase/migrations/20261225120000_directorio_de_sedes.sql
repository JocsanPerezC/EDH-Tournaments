-- Directorio de sedes y nombres por jornada (docs/decisions/0014-directorio-de-sedes.md).
-- Requiere 20261223120000_eventos.sql y 20261224120000_sedes.sql con sus
-- dependencias, incluida 20261126120000_consola_admin.sql (suspended_at).

BEGIN;

-- La publicación de una sede es una decisión explícita de su dueño.
ALTER TABLE public.venues ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT false;
GRANT INSERT (is_public), UPDATE (is_public) ON public.venues TO authenticated;

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS naming text NOT NULL DEFAULT 'date'
  CHECK (naming IN ('date', 'number', 'name'));

-- Una jornada toma la sede de la serie. Solo los torneos independientes
-- guardan una sede propia. La clave compuesta impide que sea de otra cuenta.
ALTER TABLE public.tournaments
  ADD COLUMN IF NOT EXISTS venue_id uuid,
  ADD COLUMN IF NOT EXISTS event_number integer;
ALTER TABLE public.tournaments DROP CONSTRAINT IF EXISTS tournaments_owner_venue_fkey;
ALTER TABLE public.tournaments ADD CONSTRAINT tournaments_owner_venue_fkey
  FOREIGN KEY (owner_id, venue_id) REFERENCES public.venues(owner_id, id) ON DELETE NO ACTION;
CREATE INDEX IF NOT EXISTS tournaments_venue_idx ON public.tournaments(venue_id)
  WHERE venue_id IS NOT NULL;

-- Asignar números a las jornadas anteriores sin cambiar sus nombres.
WITH editions AS (
  SELECT id, row_number() OVER (PARTITION BY event_id ORDER BY event_date)::integer AS number
  FROM public.tournaments WHERE event_id IS NOT NULL
)
UPDATE public.tournaments t SET event_number = e.number
FROM editions e WHERE t.id = e.id AND t.event_number IS NULL;

ALTER TABLE public.tournaments DROP CONSTRAINT IF EXISTS tournaments_event_number_check;
ALTER TABLE public.tournaments ADD CONSTRAINT tournaments_event_number_check CHECK (
  (event_id IS NULL AND event_number IS NULL)
  OR (event_id IS NOT NULL AND event_number IS NOT NULL AND event_number > 0 AND venue_id IS NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS tournaments_event_number_key
  ON public.tournaments(event_id, event_number) WHERE event_id IS NOT NULL;

-- El INSERT de una jornada continúa reservado al proceso interno. Al
-- actualizarla, se puede editar su nombre pero no cambiar su número.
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

  if (new.event_id, new.event_date, new.event_starts_at, new.event_number)
      is distinct from (old.event_id, old.event_date, old.event_starts_at, old.event_number) then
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
REVOKE ALL ON FUNCTION event_internal.guard_tournament() FROM PUBLIC, anon, authenticated;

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
    when 'number' then e.name || ' · #' || edition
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

-- Un cliente anterior que edita una serie sin enviar naming conserva la
-- opción elegida. Los torneos generados conservan su nombre individual.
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
    venue_id, price, visibility, status, naming,
    starts_on, start_time, time_zone, frequency, weekdays, ends_on, target
  ) values (
    coalesce(requested_id, gen_random_uuid()), account, btrim(payload->>'name'),
    payload->>'information', btrim(payload->>'format'), (payload->>'plannedRounds')::integer,
    (payload->>'maxPlayers')::integer, (payload->>'maxTables')::integer,
    (payload->>'tracksKills')::boolean, (payload->>'tracksFirstBlood')::boolean,
    (payload->>'tracksWinMethod')::boolean, array(select jsonb_array_elements_text(payload->'winMethods')),
    (payload->>'maxBracket')::smallint, array(select jsonb_array_elements_text(payload->'ruleTags')),
    selected_venue, payload->>'price', payload->>'visibility', payload->>'status',
    coalesce(payload->>'naming', 'date'),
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

-- Entrada nula si la dirección de la sede debe permanecer oculta. Las
-- cadenas vacías y coordenadas nulas mantienen el contrato del formulario.
CREATE OR REPLACE FUNCTION event_internal.venue_contact(v public.venues) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select jsonb_build_object(
    'district', coalesce(v.district, ''), 'address', coalesce(v.address, ''),
    'phone', coalesce(v.phone, ''), 'website', coalesce(v.website, ''),
    'latitude', v.latitude, 'longitude', v.longitude
  );
$$;
REVOKE ALL ON FUNCTION event_internal.venue_contact(public.venues) FROM PUBLIC, anon, authenticated;

-- Una sola definición para perfiles, listados y enlaces desde los torneos.
-- Esta vista pertenece al esquema interno, fuera de las rutas de PostgREST.
CREATE OR REPLACE VIEW event_internal.published_venues AS
  SELECT v.id, v.name, event_internal.venue_contact(v) || jsonb_build_object(
    'id', v.id, 'name', v.name, 'province', v.province, 'canton', v.canton, 'isPublic', true
  ) AS info
  FROM public.venues v JOIN public.profiles p ON p.id = v.owner_id
  WHERE v.is_public AND p.role_locked AND p.role = 'organizer' AND p.suspended_at IS NULL;
REVOKE ALL ON event_internal.published_venues FROM PUBLIC, anon, authenticated;

-- La lectura pública directa de tournaments no debe revelar el UUID de
-- una sede privada. El dueño y los administradores conservan sus políticas.
-- La consulta por slug sigue disponible y oculta solo el enlace a la sede.
CREATE OR REPLACE FUNCTION event_internal.venue_published(venue_id uuid) RETURNS boolean
    LANGUAGE sql STABLE STRICT SECURITY DEFINER SET search_path TO 'public' AS $$
  select exists (select from event_internal.published_venues v where v.id = $1);
$$;
REVOKE ALL ON FUNCTION event_internal.venue_published(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION event_internal.venue_published(uuid) TO anon, authenticated;
ALTER POLICY "public tournament read" ON public.tournaments
  USING (is_public AND (venue_id IS NULL OR event_internal.venue_published(venue_id)));

-- En Explorar, la ubicación precisa solo se muestra si la sede se publicó.
-- En Mis eventos, el dueño siempre conserva los datos necesarios para editar.
CREATE OR REPLACE FUNCTION event_internal.summary(e public.events) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select jsonb_build_object(
    'id', e.id, 'name', e.name, 'information', e.information, 'format', e.format,
    'plannedRounds', e.planned_rounds, 'maxPlayers', e.max_players, 'maxTables', e.max_tables,
    'tracksKills', e.tracks_kills, 'tracksFirstBlood', e.tracks_first_blood,
    'tracksWinMethod', e.tracks_win_method, 'winMethods', e.win_methods,
    'maxBracket', e.max_bracket, 'ruleTags', e.rule_tags,
    'venue', v.name, 'province', v.province, 'canton', v.canton,
    'venuePublic', directory.id is not null, 'price', e.price, 'naming', e.naming,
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

-- El detalle del torneo sirve tanto a get_public_tournament como a get_event.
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

-- El jugador inscrito sí recibe las indicaciones para llegar al consultar
-- el detalle del evento concreto, incluso si su sede es privada.
CREATE OR REPLACE FUNCTION public.get_event(event_id uuid) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select event_internal.summary(e) || case when viewer.joined then
    event_internal.venue_contact(v) || jsonb_build_object('venueId', v.id)
  else '{}'::jsonb end || jsonb_build_object(
    'canManage', coalesce(e.owner_id = auth.uid() and public.is_organizer(), false),
    'tournaments', coalesce((
      select jsonb_agg(event_internal.tournament_snapshot(t, true) order by t.event_date)
      from public.tournaments t where t.event_id = e.id
    ), '[]'::jsonb)
  )
  from public.events e
  join public.venues v on v.id = e.venue_id and v.owner_id = e.owner_id
  cross join lateral (
    select exists (
      select from public.tournaments t join public.players p on p.tournament_id = t.id
      where t.event_id = e.id and p.profile_id = auth.uid()
    ) as joined
  ) viewer
  where e.id = $1 and (
    e.visibility in ('public', 'unlisted') or e.owner_id = auth.uid() or viewer.joined
  );
$$;
REVOKE ALL ON FUNCTION public.get_event(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_event(uuid) TO anon, authenticated, service_role;

-- El directorio permite descubrir sedes aunque todavía no tengan torneos.
CREATE OR REPLACE FUNCTION public.list_public_venues() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select coalesce(jsonb_agg(v.info order by v.name, v.id), '[]'::jsonb)
  from event_internal.published_venues v
  where exists (
    select from public.profiles p where p.id = auth.uid()
      and p.role_locked and p.role = 'player' and p.suspended_at is null
  );
$$;
REVOKE ALL ON FUNCTION public.list_public_venues() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_public_venues() TO authenticated;

-- El perfil se puede compartir sin sesión. Mantener la misma respuesta para
-- cualquier visitante, incluido el propietario. Solo se cuentan inscritos.
CREATE OR REPLACE FUNCTION public.get_public_venue(venue_id uuid) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select v.info || jsonb_build_object(
    'events', coalesce((
      select jsonb_agg(event_internal.summary(e) order by e.name, e.id)
      from public.events e where e.venue_id = v.id and e.visibility = 'public'
    ), '[]'::jsonb),
    'tournaments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'name', t.name, 'format', t.format, 'status', t.status,
        'publicSlug', t.public_slug, 'eventDate', t.event_date, 'createdAt', t.created_at,
        'players', (select count(*) from public.players p where p.tournament_id = t.id)
      ) order by t.created_at desc, t.id)
      from public.tournaments t
      where t.is_public and t.status in ('activo', 'finalizado') and (
        t.venue_id = v.id or t.event_id in (
          select e.id from public.events e where e.venue_id = v.id and e.visibility = 'public'
        )
      )
    ), '[]'::jsonb)
  )
  from event_internal.published_venues v where v.id = $1;
$$;
REVOKE ALL ON FUNCTION public.get_public_venue(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_venue(uuid) TO anon, authenticated, service_role;

COMMIT;
