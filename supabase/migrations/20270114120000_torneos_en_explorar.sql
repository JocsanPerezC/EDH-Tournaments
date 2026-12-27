-- Torneos en Explorar: quien organiza decide si su torneo se puede encontrar ahí.
--
-- `listed` es solo eso. `is_public` sigue siendo otra cosa: que la página /t/<enlace> abra.
-- Un torneo privado (listed = false) conserva su enlace, su QR y su código.
-- Las jornadas de un evento no la usan: se encuentran por su evento.
--
-- Requiere 20270107120000_imagen_de_sede.sql (published_venues) y
-- 20261225120000_directorio_de_sedes.sql. Redefine completa public.get_public_venue: la página
-- de una sede deja de mostrar los torneos sueltos privados.

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'tournaments' AND column_name = 'listed'
  ) THEN
    ALTER TABLE public.tournaments ADD COLUMN listed boolean NOT NULL DEFAULT false;
    -- Los ya terminados con sede salían en la página de esa sede: se conservan ahí. No llegan a
    -- Explorar, que solo muestra torneos activos. Solo la primera vez que se aplica.
    UPDATE public.tournaments SET listed = true
    WHERE event_id IS NULL AND venue_id IS NOT NULL AND is_public AND status = 'finalizado';
  END IF;
END;
$$;

-- Igual que list_public_venues: solo para cuentas de jugador. De una sede privada no sale nada.
CREATE OR REPLACE FUNCTION public.list_public_tournaments() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', t.id, 'name', t.name, 'format', t.format, 'publicSlug', t.public_slug,
    'createdAt', t.created_at, 'plannedRounds', t.planned_rounds, 'maxPlayers', t.max_players,
    'maxBracket', t.max_bracket, 'imagePath', t.image_path,
    'players', (select count(*) from public.players p where p.tournament_id = t.id and p.is_active),
    'rounds', (select count(*) from public.rounds r where r.tournament_id = t.id),
    'place', v.info
  ) order by t.created_at desc, t.id), '[]'::jsonb)
  from public.tournaments t
  join public.profiles o on o.id = t.owner_id
    and o.role_locked and o.role = 'organizer' and o.suspended_at is null
  left join event_internal.published_venues v on v.id = t.venue_id
  where t.listed and t.is_public and t.event_id is null and t.status = 'activo' and exists (
    select from public.profiles p where p.id = auth.uid()
      and p.role_locked and p.role = 'player' and p.suspended_at is null
  );
$$;
REVOKE ALL ON FUNCTION public.list_public_tournaments() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_public_tournaments() TO authenticated;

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
