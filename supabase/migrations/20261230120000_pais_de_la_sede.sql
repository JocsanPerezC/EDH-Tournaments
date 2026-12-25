-- País de cada sede, para usar la app fuera de Costa Rica
-- (docs/decisions/0015-sedes-de-cualquier-pais.md).
-- Requiere 20261224120000_sedes.sql, 20261225120000_directorio_de_sedes.sql y
-- 20261228120000_imagen_de_evento.sql. Redefine completas la vista
-- published_venues y event_internal.summary, y solo les agrega country.

BEGIN;

-- Código ISO de dos letras; el nombre lo pone la app en cada idioma. Las sedes
-- que ya existen son de Costa Rica. El valor por defecto también cubre a quien
-- tenga abierta una versión de la app que todavía no envía el país.
ALTER TABLE public.venues ADD COLUMN IF NOT EXISTS country text NOT NULL DEFAULT 'CR';
ALTER TABLE public.venues DROP CONSTRAINT IF EXISTS venues_country_check;
ALTER TABLE public.venues ADD CONSTRAINT venues_country_check CHECK (country ~ '^[A-Z]{2}$');
GRANT INSERT (country), UPDATE (country) ON public.venues TO authenticated;

-- province guarda la provincia, el estado o la región, y canton la ciudad o el
-- cantón. Hay países sin regiones, así que la primera pasa a ser opcional.
ALTER TABLE public.venues DROP CONSTRAINT IF EXISTS venues_province_check;
ALTER TABLE public.venues ADD CONSTRAINT venues_province_check CHECK (char_length(province) <= 80);

CREATE OR REPLACE VIEW event_internal.published_venues AS
  SELECT v.id, v.name, event_internal.venue_contact(v) || jsonb_build_object(
    'id', v.id, 'name', v.name, 'country', v.country, 'province', v.province,
    'canton', v.canton, 'isPublic', true
  ) AS info
  FROM public.venues v JOIN public.profiles p ON p.id = v.owner_id
  WHERE v.is_public AND p.role_locked AND p.role = 'organizer' AND p.suspended_at IS NULL;
REVOKE ALL ON event_internal.published_venues FROM PUBLIC, anon, authenticated;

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

-- Regiones y ciudades ya escritas en un país, para sugerirlas y evitar variantes
-- como «San José» y «San Jose». Solo salen las propias y las de sedes públicas.
CREATE OR REPLACE FUNCTION public.list_venue_areas(country text) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select coalesce(jsonb_agg(jsonb_build_object('province', a.province, 'canton', a.canton)
    order by a.province, a.canton), '[]'::jsonb)
  from (
    select distinct v.province, v.canton
    from public.venues v left join event_internal.published_venues d on d.id = v.id
    where v.country = $1 and (v.owner_id = auth.uid() or d.id is not null)
    limit 1000
  ) a
  where exists (
    select from public.profiles p where p.id = auth.uid()
      and p.role_locked and p.role = 'organizer' and p.suspended_at is null
  );
$$;
REVOKE ALL ON FUNCTION public.list_venue_areas(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_venue_areas(text) TO authenticated;

COMMIT;
