-- Sedes reutilizables por organizador (docs/decisions/0013-sedes.md).
-- Después de 20261223120000_eventos.sql y sus dependencias. La política de
-- sedes también usa profiles.suspended_at de 20261126120000_consola_admin.sql.
-- Convierte ubicaciones, reemplaza las dos funciones que las leen o escriben
-- y retira las columnas anteriores en una sola transacción.

BEGIN;

CREATE TABLE IF NOT EXISTS public.venues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  province text NOT NULL CHECK (char_length(btrim(province)) BETWEEN 1 AND 80),
  canton text NOT NULL CHECK (char_length(btrim(canton)) BETWEEN 1 AND 80),
  district text NOT NULL DEFAULT '' CHECK (char_length(district) <= 80),
  address text NOT NULL DEFAULT '' CHECK (char_length(address) <= 300),
  phone text NOT NULL DEFAULT '' CHECK (phone = '' OR (
    char_length(phone) <= 30 AND phone ~ '^[+]?[0-9 ().-]+$' AND
    char_length(regexp_replace(phone, '[^0-9]', '', 'g')) BETWEEN 5 AND 15
  )),
  website text NOT NULL DEFAULT '' CHECK (website = '' OR (
    char_length(website) <= 300 AND position(chr(92) in website) = 0 AND
    website ~* '^https?://[^/:?#@[:space:]]+[.][^/:?#@[:space:]]+(:[0-9]{1,5})?([/?#][^[:space:]]*)?$'
  )),
  latitude double precision CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision CHECK (longitude BETWEEN -180 AND 180),
  CHECK ((latitude IS NULL) = (longitude IS NULL)),
  UNIQUE (owner_id, id)
);

ALTER TABLE public.venues ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.venues FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.venues TO authenticated;
GRANT INSERT (name, province, canton, district, address, phone, website, latitude, longitude),
      UPDATE (name, province, canton, district, address, phone, website, latitude, longitude)
  ON public.venues TO authenticated;

-- La condición de FOR ALL también se usa como WITH CHECK en INSERT y UPDATE.
-- El directorio es privado. Cada evento publica solo su sede, según su visibilidad.
DROP POLICY IF EXISTS "organizer own venues" ON public.venues;
CREATE POLICY "organizer own venues" ON public.venues FOR ALL TO authenticated
  USING (owner_id = (SELECT auth.uid()) AND EXISTS (
    SELECT FROM public.profiles p WHERE p.id = (SELECT auth.uid())
      AND p.role_locked AND p.role = 'organizer' AND p.suspended_at IS NULL
  ));

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS venue_id uuid;

-- Cada combinación exacta del mismo dueño se convierte en una sede.
-- Dos tiendas con el mismo nombre y direcciones distintas permanecen separadas.
DO $$
BEGIN
  IF EXISTS (
    SELECT FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'events' AND column_name = 'venue'
  ) THEN
    WITH locations AS (
      INSERT INTO public.venues (owner_id, name, province, canton, address, latitude, longitude)
      SELECT DISTINCT owner_id, venue, province, canton, address, latitude, longitude
      FROM public.events WHERE venue_id IS NULL
      RETURNING *
    )
    UPDATE public.events e SET venue_id = v.id
    FROM locations v
    WHERE e.venue_id IS NULL AND e.owner_id = v.owner_id AND e.venue = v.name
      AND e.province = v.province AND e.canton = v.canton AND e.address = v.address
      AND e.latitude IS NOT DISTINCT FROM v.latitude
      AND e.longitude IS NOT DISTINCT FROM v.longitude;

    IF EXISTS (
      SELECT FROM public.events e LEFT JOIN public.venues v ON v.id = e.venue_id
      WHERE (e.owner_id, e.venue, e.province, e.canton, e.address, e.latitude, e.longitude)
        IS DISTINCT FROM (v.owner_id, v.name, v.province, v.canton, v.address, v.latitude, v.longitude)
    ) THEN RAISE EXCEPTION 'venue_migration_mismatch'; END IF;
  END IF;
END;
$$;

-- La clave compuesta impide enlazar una sede ajena. NO ACTION evita borrar
-- sedes en uso sin impedir que el cierre de cuenta elimine ambas tablas en cascada.
ALTER TABLE public.events ALTER COLUMN venue_id SET NOT NULL;
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_owner_venue_fkey;
ALTER TABLE public.events ADD CONSTRAINT events_owner_venue_fkey
  FOREIGN KEY (owner_id, venue_id) REFERENCES public.venues(owner_id, id) ON DELETE NO ACTION;
CREATE INDEX IF NOT EXISTS events_venue_idx ON public.events(venue_id);

-- Conservar el calendario y los permisos de 20261223120000. Solo el id de la
-- sede seleccionada procede del cliente, nunca su dirección ni sus contactos.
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
    venue_id, price, visibility, status,
    starts_on, start_time, time_zone, frequency, weekdays, ends_on, target
  ) values (
    coalesce(requested_id, gen_random_uuid()), account, btrim(payload->>'name'),
    payload->>'information', btrim(payload->>'format'), (payload->>'plannedRounds')::integer,
    (payload->>'maxPlayers')::integer, (payload->>'maxTables')::integer,
    (payload->>'tracksKills')::boolean, (payload->>'tracksFirstBlood')::boolean,
    (payload->>'tracksWinMethod')::boolean, array(select jsonb_array_elements_text(payload->'winMethods')),
    (payload->>'maxBracket')::smallint, array(select jsonb_array_elements_text(payload->'ruleTags')),
    selected_venue, payload->>'price', payload->>'visibility', payload->>'status',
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

-- list_events y get_event comparten este resumen. El LEFT JOIN conserva
-- la sede aunque todavía no haya ningún torneo.
CREATE OR REPLACE FUNCTION event_internal.summary(e public.events) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select jsonb_build_object(
    'id', e.id, 'name', e.name, 'information', e.information, 'format', e.format,
    'plannedRounds', e.planned_rounds, 'maxPlayers', e.max_players, 'maxTables', e.max_tables,
    'tracksKills', e.tracks_kills, 'tracksFirstBlood', e.tracks_first_blood,
    'tracksWinMethod', e.tracks_win_method, 'winMethods', e.win_methods,
    'maxBracket', e.max_bracket, 'ruleTags', e.rule_tags,
    'venueId', v.id, 'venue', v.name, 'province', v.province, 'canton', v.canton,
    'district', v.district, 'address', v.address, 'phone', v.phone, 'website', v.website,
    'latitude', v.latitude, 'longitude', v.longitude, 'price', e.price,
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
  )
  from public.venues v
  left join public.tournaments t on t.event_id = e.id
  where v.id = e.venue_id and v.owner_id = e.owner_id
  group by v.id;
$$;
REVOKE ALL ON FUNCTION event_internal.summary(public.events) FROM PUBLIC, anon, authenticated;

ALTER TABLE public.events
  DROP COLUMN IF EXISTS venue,
  DROP COLUMN IF EXISTS province,
  DROP COLUMN IF EXISTS canton,
  DROP COLUMN IF EXISTS address,
  DROP COLUMN IF EXISTS latitude,
  DROP COLUMN IF EXISTS longitude;

COMMIT;
