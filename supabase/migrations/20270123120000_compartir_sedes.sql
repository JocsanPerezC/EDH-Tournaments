-- Compartir una sede: otro organizador pide permiso para usarla en vez de crearla repetida
-- (docs/decisions/0026-compartir-sedes.md).
--
-- 1) `venue_permissions` guarda una fila por sede y organizador: pedido, aceptado o rechazado.
--    Nadie la lee directo: todo pasa por funciones. Solo se pide permiso para sedes públicas.
-- 2) Un evento o torneo usa una sede propia o una con permiso aceptado. Antes lo aseguraba la
--    clave compuesta (dueño, sede); ahora, el disparador guard_venue_use.
-- 3) Al quitar el permiso o borrar la sede no se borra nada de quien la usaba: lo terminado se
--    queda en la página de la sede, los torneos que faltan quedan sin sede y los eventos pasan a
--    una copia privada en su cuenta (un evento siempre necesita sede).
-- 4) find_similar_venues busca sedes públicas parecidas para no crear otra igual.
--
-- Requiere 20270118120000_orden_de_desempate.sql (save_event y event_internal.summary),
-- 20270114120000_torneos_en_explorar.sql (get_public_venue) y
-- 20270107120000_imagen_de_sede.sql (published_venues). Redefine completas esas funciones y
-- public.get_event (20261225120000): dejan de exigir que la sede y el evento sean de la misma
-- cuenta, la dirección de una privada exige el permiso, y la página de la sede no muestra lo de un
-- organizador suspendido.

BEGIN;

CREATE TABLE IF NOT EXISTS public.venue_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  message text NOT NULL DEFAULT '' CHECK (char_length(message) <= 200),
  -- Rechazada y ya quitada de su lista por quien la pidió.
  dismissed boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  responded_at timestamp with time zone,
  UNIQUE (venue_id, profile_id)
);
CREATE INDEX IF NOT EXISTS venue_permissions_profile_idx ON public.venue_permissions (profile_id);

ALTER TABLE public.venue_permissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.venue_permissions FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.venue_permissions TO service_role;

-- Ayudas internas: no se pueden llamar desde la app.
CREATE OR REPLACE FUNCTION event_internal.is_active_organizer(account uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select exists (
    select from public.profiles p
    where p.id = $1 and p.role_locked and p.role = 'organizer' and p.suspended_at is null
  );
$$;
REVOKE ALL ON FUNCTION event_internal.is_active_organizer(uuid) FROM PUBLIC, anon, authenticated;

-- Cuenta de quien llama; falla si no es de organizador.
CREATE OR REPLACE FUNCTION event_internal.require_organizer() RETURNS uuid
    LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  if auth.uid() is null or not event_internal.is_active_organizer(auth.uid()) then
    raise exception 'Organizer account required';
  end if;
  return auth.uid();
end;
$$;
REVOKE ALL ON FUNCTION event_internal.require_organizer() FROM PUBLIC, anon, authenticated;

-- El nombre con que se muestra una cuenta a otro organizador.
CREATE OR REPLACE FUNCTION event_internal.account_name(account uuid) RETURNS text
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select coalesce(nullif(btrim(p.nickname), ''), nullif(btrim(p.display_name), ''), '')
  from public.profiles p where p.id = $1;
$$;
REVOKE ALL ON FUNCTION event_internal.account_name(uuid) FROM PUBLIC, anon, authenticated;

-- Texto para comparar: sin tildes, mayúsculas, espacios ni signos.
CREATE OR REPLACE FUNCTION event_internal.plain_text(value text) RETURNS text
    LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  select regexp_replace(
    lower(regexp_replace(normalize(coalesce($1, ''), NFD), '[\u0300-\u036f]', '', 'g')),
    '[[:space:][:punct:]]+', '', 'g'
  );
$$;
REVOKE ALL ON FUNCTION event_internal.plain_text(text) FROM PUBLIC, anon, authenticated;

-- Una sede se usa si es propia o si su dueño aceptó.
CREATE OR REPLACE FUNCTION event_internal.can_use_venue(account uuid, place uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select exists (select from public.venues v where v.id = $2 and v.owner_id = $1)
    or exists (
      select from public.venue_permissions p
      where p.venue_id = $2 and p.profile_id = $1 and p.status = 'accepted'
    );
$$;
REVOKE ALL ON FUNCTION event_internal.can_use_venue(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- Bloquea el permiso mientras se guarda: si se lo quitan a la vez, uno de los dos espera al otro.
-- Primero el perfil de quien la usa, como en save_event y remove_venue_permission.
CREATE OR REPLACE FUNCTION event_internal.guard_venue_use() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  if new.venue_id is null or (tg_op = 'UPDATE'
    and (new.venue_id, new.owner_id) is not distinct from (old.venue_id, old.owner_id))
  then return new; end if;
  if exists (select from public.venues v where v.id = new.venue_id and v.owner_id = new.owner_id)
  then return new; end if;
  perform 1 from public.profiles where id = new.owner_id for no key update;
  perform 1 from public.venue_permissions p
  where p.venue_id = new.venue_id and p.profile_id = new.owner_id and p.status = 'accepted'
  for key share;
  if not found then raise exception 'event_venue'; end if;
  return new;
end;
$$;
REVOKE ALL ON FUNCTION event_internal.guard_venue_use() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS guard_venue_use ON public.events;
CREATE TRIGGER guard_venue_use BEFORE INSERT OR UPDATE OF venue_id, owner_id ON public.events
  FOR EACH ROW EXECUTE FUNCTION event_internal.guard_venue_use();
DROP TRIGGER IF EXISTS guard_venue_use ON public.tournaments;
CREATE TRIGGER guard_venue_use BEFORE INSERT OR UPDATE OF venue_id, owner_id ON public.tournaments
  FOR EACH ROW EXECUTE FUNCTION event_internal.guard_venue_use();

-- Reabrir un torneo terminado de una sede que ya no puede usar lo deja sin sede, como los que
-- faltaban cuando perdió el permiso.
CREATE OR REPLACE FUNCTION event_internal.guard_venue_reopened() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  if not event_internal.can_use_venue(new.owner_id, new.venue_id) then new.venue_id := null; end if;
  return new;
end;
$$;
REVOKE ALL ON FUNCTION event_internal.guard_venue_reopened() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_venue_reopened ON public.tournaments;
CREATE TRIGGER guard_venue_reopened BEFORE UPDATE OF status ON public.tournaments
  FOR EACH ROW WHEN (old.status = 'finalizado' AND new.status <> 'finalizado' AND new.venue_id IS NOT NULL)
  EXECUTE FUNCTION event_internal.guard_venue_reopened();

-- NO ACTION, como antes: una sede en uso por su dueño no se borra, y eliminar la cuenta sí puede.
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_owner_venue_fkey;
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_venue_id_fkey;
ALTER TABLE public.events ADD CONSTRAINT events_venue_id_fkey
  FOREIGN KEY (venue_id) REFERENCES public.venues(id) ON DELETE NO ACTION;
ALTER TABLE public.tournaments DROP CONSTRAINT IF EXISTS tournaments_owner_venue_fkey;
ALTER TABLE public.tournaments DROP CONSTRAINT IF EXISTS tournaments_venue_id_fkey;
ALTER TABLE public.tournaments ADD CONSTRAINT tournaments_venue_id_fkey
  FOREIGN KEY (venue_id) REFERENCES public.venues(id) ON DELETE NO ACTION;

-- Un evento también termina al pasar su última fecha o al llegar a su meta, sin que cambie su
-- estado: igual que `eventStatus` en la app.
CREATE OR REPLACE FUNCTION event_internal.event_over(e public.events) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select e.status = 'ended'
    or coalesce(e.ends_on < (now() at time zone e.time_zone)::date, false)
    or coalesce(e.target <= (
      select count(*) from public.tournaments t where t.event_id = e.id and t.status = 'finalizado'
    ), false);
$$;
REVOKE ALL ON FUNCTION event_internal.event_over(public.events) FROM PUBLIC, anon, authenticated;

-- Separa de una sede lo de otra cuenta. `everything` incluye lo terminado: solo al borrar la sede.
CREATE OR REPLACE FUNCTION event_internal.detach_venue(place public.venues, account uuid, everything boolean)
    RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  copy uuid;
  moved uuid[];
begin
  update public.tournaments t set venue_id = null
  where t.venue_id = place.id and t.owner_id = account and (everything or t.status <> 'finalizado');
  select array_agg(e.id) into moved from public.events e
  where e.venue_id = place.id and e.owner_id = account
    and (everything or not event_internal.event_over(e));
  if moved is null then return; end if;
  -- Privada y sin la foto, cuyo archivo es de la sede original.
  insert into public.venues (
    owner_id, name, country, province, canton, district, address, phone, website,
    latitude, longitude, is_public
  ) values (
    account, place.name, place.country, place.province, place.canton, place.district, place.address,
    place.phone, place.website, place.latitude, place.longitude, false
  ) returning id into copy;
  update public.events e set venue_id = copy where e.id = any (moved);
end;
$$;
REVOKE ALL ON FUNCTION event_internal.detach_venue(public.venues, uuid, boolean)
  FROM PUBLIC, anon, authenticated;

-- Lo que usan otros no impide borrar la sede ni la cuenta de su dueño.
CREATE OR REPLACE FUNCTION event_internal.release_venue() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  account uuid;
begin
  -- Si a la vez se elimina la cuenta que la usaba, lo suyo se va con ella.
  for account in
    select p.id from public.profiles p where p.id <> old.owner_id and (
      exists (select from public.events e where e.venue_id = old.id and e.owner_id = p.id)
      or exists (select from public.tournaments t where t.venue_id = old.id and t.owner_id = p.id)
    )
  loop
    perform event_internal.detach_venue(old, account, true);
  end loop;
  return old;
end;
$$;
REVOKE ALL ON FUNCTION event_internal.release_venue() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS release_venue ON public.venues;
CREATE TRIGGER release_venue BEFORE DELETE ON public.venues
  FOR EACH ROW EXECUTE FUNCTION event_internal.release_venue();

-- Hasta 3 sedes públicas de otras cuentas que podrían ser la que se está agregando: a 100 metros
-- del punto, o con un nombre parecido en la misma ciudad (en el mismo país si aún no se escribió).
-- `relation` es lo que ya hay entre quien pregunta y esa sede.
CREATE OR REPLACE FUNCTION public.find_similar_venues(
  p_name text, p_country text, p_canton text, p_latitude double precision, p_longitude double precision
) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  with asked as (
    select event_internal.plain_text(p_name) as name, event_internal.plain_text(p_canton) as canton
  ), candidates as (
    select v.id, v.owner_id, d.info,
      event_internal.plain_text(v.name) as name, event_internal.plain_text(v.canton) as canton,
      -- Grados a metros: a esta distancia la curvatura no cuenta.
      sqrt(power((v.latitude - p_latitude) * 111320, 2)
        + power((v.longitude - p_longitude) * 111320 * cos(radians(p_latitude)), 2)) as meters
    from event_internal.published_venues d join public.venues v on v.id = d.id
    where v.owner_id <> auth.uid() and v.country = p_country
  ), found as (
    select c.*, c.name = a.name as same_name
    from candidates c cross join asked a
    where coalesce(c.meters <= 100, false) or (
      a.name <> '' and (a.canton = '' or c.canton = a.canton) and (c.name = a.name or (
        least(char_length(a.name), char_length(c.name)) >= 4
        and (position(a.name in c.name) > 0 or position(c.name in a.name) > 0)
      ))
    )
    order by same_name desc, c.meters nulls last, c.name, c.id
    limit 3
  )
  select coalesce(jsonb_agg(f.info || jsonb_build_object(
    'ownerName', event_internal.account_name(f.owner_id),
    'relation', coalesce((
      select p.status from public.venue_permissions p
      where p.venue_id = f.id and p.profile_id = auth.uid()
        and (p.status <> 'rejected' or p.responded_at > now() - interval '30 days')
    ), 'none')
  ) order by f.same_name desc, f.meters nulls last, f.name, f.id), '[]'::jsonb)
  from found f
  where event_internal.is_active_organizer(auth.uid());
$$;
REVOKE ALL ON FUNCTION public.find_similar_venues(text, text, text, double precision, double precision)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.find_similar_venues(text, text, text, double precision, double precision)
  TO authenticated;

-- Devuelve qué pasó: 'sent', 'pending', 'accepted', 'rejected' (hace menos de 30 días),
-- 'not_found' (no es pública o es propia) o 'limit'.
CREATE OR REPLACE FUNCTION public.request_venue_permission(p_venue_id uuid, p_message text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  me uuid := event_internal.require_organizer();
  existing public.venue_permissions;
begin
  if not exists (
    select from event_internal.published_venues d join public.venues v on v.id = d.id
    where d.id = p_venue_id and v.owner_id <> me
  ) then return 'not_found'; end if;
  -- Serializar por cuenta: dos envíos a la vez no pasan el límite ni chocan entre sí.
  perform 1 from public.profiles where id = me for update;
  select * into existing from public.venue_permissions p
  where p.venue_id = p_venue_id and p.profile_id = me for update;
  if existing.status in ('pending', 'accepted') then return existing.status; end if;
  if existing.status = 'rejected' and existing.responded_at > now() - interval '30 days' then
    return 'rejected';
  end if;
  if (select count(*) from public.venue_permissions p
      where p.profile_id = me and p.status = 'pending') >= 20 then
    return 'limit';
  end if;
  insert into public.venue_permissions as p (venue_id, profile_id, message)
  values (p_venue_id, me, left(btrim(coalesce(p_message, '')), 200))
  on conflict (venue_id, profile_id) do update set
    status = 'pending', message = excluded.message, dismissed = false,
    created_at = now(), responded_at = null;
  return 'sent';
end;
$$;
REVOKE ALL ON FUNCTION public.request_venue_permission(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_venue_permission(uuid, text) TO authenticated;

-- Sedes de otras cuentas que se pueden usar o que se pidieron. La dirección y el contacto solo van
-- con el permiso aceptado. Con `p_owner`, la administración ve las que puede usar esa cuenta.
CREATE OR REPLACE FUNCTION public.get_shared_venues(p_owner uuid DEFAULT NULL) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select coalesce(jsonb_agg(
    case when p.status = 'accepted' then
      event_internal.venue_contact(v) || jsonb_build_object('imagePath', v.image_path)
    else event_internal.venue_contact(null::public.venues) end
    || jsonb_build_object(
      'id', v.id, 'name', v.name, 'country', v.country, 'province', v.province, 'canton', v.canton,
      'isPublic', v.is_public, 'ownerName', event_internal.account_name(v.owner_id),
      'permissionId', p.id, 'status', p.status
    ) order by v.name, v.id), '[]'::jsonb)
  from public.venue_permissions p join public.venues v on v.id = p.venue_id
  where p.profile_id = coalesce(p_owner, auth.uid()) and not p.dismissed and case
    when p_owner is null or p_owner = auth.uid() then event_internal.is_active_organizer(auth.uid())
    else public.is_admin() and p.status = 'accepted'
  end
  -- De una que dejó de ser pública no se cuenta nada a quien no tiene permiso.
  and (p.status = 'accepted' or event_internal.venue_published(v.id));
$$;
REVOKE ALL ON FUNCTION public.get_shared_venues(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_shared_venues(uuid) TO authenticated;

-- Quién pidió permiso y quién ya lo tiene, en las sedes propias: solo su apodo y su foto.
CREATE OR REPLACE FUNCTION public.get_venue_permissions() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'venueId', v.id, 'venueName', v.name, 'status', p.status, 'message', p.message,
    'name', event_internal.account_name(p.profile_id), 'avatarUrl', o.avatar_url
  ) order by p.created_at, p.id), '[]'::jsonb)
  from public.venue_permissions p
  join public.venues v on v.id = p.venue_id
  join public.profiles o on o.id = p.profile_id
  where v.owner_id = auth.uid() and event_internal.is_active_organizer(auth.uid())
    and (p.status = 'accepted'
      or (p.status = 'pending' and event_internal.is_active_organizer(p.profile_id)));
$$;
REVOKE ALL ON FUNCTION public.get_venue_permissions() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_venue_permissions() TO authenticated;

-- Cuántas faltan por responder, para el aviso del menú.
CREATE OR REPLACE FUNCTION public.count_venue_requests() RETURNS integer
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select count(*)::integer
  from public.venue_permissions p join public.venues v on v.id = p.venue_id
  where v.owner_id = auth.uid() and p.status = 'pending'
    and event_internal.is_active_organizer(auth.uid())
    and event_internal.is_active_organizer(p.profile_id);
$$;
REVOKE ALL ON FUNCTION public.count_venue_requests() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.count_venue_requests() TO authenticated;

-- Acepta o rechaza. Falso si la solicitud ya no estaba: la cancelaron o ya se respondió.
CREATE OR REPLACE FUNCTION public.answer_venue_request(p_id uuid, p_accept boolean) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  me uuid := event_internal.require_organizer();
begin
  update public.venue_permissions p
  set status = case when p_accept then 'accepted' else 'rejected' end, responded_at = now()
  from public.venues v
  where p.id = p_id and p.status = 'pending' and v.id = p.venue_id and v.owner_id = me;
  return found;
end;
$$;
REVOKE ALL ON FUNCTION public.answer_venue_request(uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.answer_venue_request(uuid, boolean) TO authenticated;

-- Quita el permiso: lo hace quien administra la sede o quien la usa. Este último también cancela
-- una solicitud o quita de su lista la que le rechazaron.
CREATE OR REPLACE FUNCTION public.remove_venue_permission(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  me uuid := event_internal.require_organizer();
  given public.venue_permissions;
  place public.venues;
begin
  -- Mismo orden que al guardar (perfil y después permiso), para que no se bloqueen entre sí.
  perform 1 from public.profiles
  where id = (select p.profile_id from public.venue_permissions p where p.id = p_id)
  for no key update;
  select p.* into given from public.venue_permissions p join public.venues v on v.id = p.venue_id
  where p.id = p_id and (p.profile_id = me or (v.owner_id = me and p.status = 'accepted'))
  for update of p;
  if not found then return; end if;
  if given.status = 'rejected' then
    update public.venue_permissions set dismissed = true where id = p_id;
    return;
  end if;
  -- Primero el permiso: lo que se esté guardando con él termina antes y también se separa.
  delete from public.venue_permissions where id = p_id;
  if given.status = 'accepted' then
    select * into place from public.venues where id = given.venue_id;
    perform event_internal.detach_venue(place, given.profile_id, false);
  end if;
end;
$$;
REVOKE ALL ON FUNCTION public.remove_venue_permission(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.remove_venue_permission(uuid) TO authenticated;

-- Versión anterior en 20270118120000: la sede puede ser de otra cuenta que dio permiso.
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
  -- Que sea propia o prestada lo comprueba el disparador guard_venue_use.
  if selected_venue is null then raise exception 'event_venue'; end if;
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
  -- Sin permiso (un evento que ya había terminado), la dirección deja de verse.
  ) || case when directory.id is not null
    or (e.owner_id = auth.uid() and event_internal.can_use_venue(e.owner_id, v.id)) then
    event_internal.venue_contact(v) || jsonb_build_object('venueId', v.id)
  else
    event_internal.venue_contact(null::public.venues) || jsonb_build_object('venueId', null)
  end
  from public.venues v
  left join event_internal.published_venues directory on directory.id = v.id
  left join public.tournaments t on t.event_id = e.id
  where v.id = e.venue_id
  group by v.id, directory.id;
$$;
REVOKE ALL ON FUNCTION event_internal.summary(public.events) FROM PUBLIC, anon, authenticated;

-- Versión anterior en 20261225120000.
CREATE OR REPLACE FUNCTION public.get_event(event_id uuid) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select event_internal.summary(e) || case
    when viewer.joined and event_internal.can_use_venue(e.owner_id, v.id) then
    event_internal.venue_contact(v) || jsonb_build_object('venueId', v.id)
  else '{}'::jsonb end || jsonb_build_object(
    'canManage', coalesce(e.owner_id = auth.uid() and public.is_organizer(), false),
    'tournaments', coalesce((
      select jsonb_agg(event_internal.tournament_snapshot(t, true) order by t.event_date)
      from public.tournaments t where t.event_id = e.id
    ), '[]'::jsonb)
  )
  from public.events e
  join public.venues v on v.id = e.venue_id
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

-- Versión anterior en 20270114120000.
CREATE OR REPLACE FUNCTION public.get_public_venue(venue_id uuid) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select v.info || jsonb_build_object(
    'events', coalesce((
      select jsonb_agg(event_internal.summary(e) order by e.name, e.id)
      from public.events e
      where e.venue_id = v.id and e.visibility = 'public'
        and event_internal.is_active_organizer(e.owner_id)
    ), '[]'::jsonb),
    'tournaments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'name', t.name, 'format', t.format, 'status', t.status,
        'publicSlug', t.public_slug, 'eventDate', t.event_date, 'createdAt', t.created_at,
        'players', (select count(*) from public.players p where p.tournament_id = t.id)
      ) order by t.created_at desc, t.id)
      from public.tournaments t
      where t.is_public and t.status in ('activo', 'finalizado')
        and event_internal.is_active_organizer(t.owner_id) and (
        (t.venue_id = v.id and t.listed) or t.event_id in (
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
