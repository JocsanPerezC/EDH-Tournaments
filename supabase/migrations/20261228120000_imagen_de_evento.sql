-- Imagen opcional de un evento (docs/decisions/0012-eventos.md).
-- Requiere 20261223120000_eventos.sql, 20261224120000_sedes.sql y
-- 20261225120000_directorio_de_sedes.sql. Redefine event_internal.summary
-- completa y solo agrega imagePath.

BEGIN;

-- Se guarda la ruta en Storage y no una dirección, para que nadie pueda
-- mostrar una imagen de otro sitio. La carpeta es el evento, no la cuenta.
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS image_path text;
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_image_path_check;
ALTER TABLE public.events ADD CONSTRAINT events_image_path_check
  CHECK (image_path ~ ('^' || id::text || '/[0-9a-f-]{36}$'));

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('event-images', 'event-images', true, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- El bucket público sirve cada imagen por su dirección sin necesitar una
-- política de lectura. Así nadie puede listar las de los eventos privados.
DROP POLICY IF EXISTS "organizers upload event images" ON storage.objects;
CREATE POLICY "organizers upload event images" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'event-images' AND public.is_organizer()
  AND (storage.foldername(name))[1] IN (SELECT e.id::text FROM public.events e WHERE e.owner_id = auth.uid())
);

-- Por autor y no por evento, para poder borrar el archivo de un evento ya
-- eliminado. Storage necesita SELECT para borrar.
DROP POLICY IF EXISTS "authors read event images" ON storage.objects;
CREATE POLICY "authors read event images" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'event-images' AND owner_id = auth.uid()::text);
DROP POLICY IF EXISTS "authors delete event images" ON storage.objects;
CREATE POLICY "authors delete event images" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'event-images' AND owner_id = auth.uid()::text);

-- Cambia o quita (path nulo) la imagen. Devuelve la ruta anterior para que
-- el cliente borre ese archivo.
CREATE OR REPLACE FUNCTION public.set_event_image(event_id uuid, path text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  previous text;
begin
  select e.image_path into previous from public.events e
  join public.profiles p on p.id = e.owner_id and p.suspended_at is null
  where e.id = $1 and e.owner_id = auth.uid() and public.is_organizer()
  for update of e;
  if not found then raise exception 'event_forbidden'; end if;
  update public.events e set image_path = $2 where e.id = $1;
  return previous;
end;
$$;
REVOKE ALL ON FUNCTION public.set_event_image(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_event_image(uuid, text) TO authenticated;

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
    'imagePath', e.image_path,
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

COMMIT;
