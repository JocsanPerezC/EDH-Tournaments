-- Imagen opcional de un torneo. Sin una propia, el torneo de un evento muestra la del
-- evento. Sigue el diseño de 20261228120000_imagen_de_evento.sql.
--
-- Requiere 20270104120000_editar_eventos_en_administracion.sql (acciones del registro).
-- Redefine event_internal.tournament_snapshot completa y solo agrega imagePath y
-- eventImagePath.

BEGIN;

-- Se guarda la ruta en Storage y no una dirección, para que nadie pueda mostrar una
-- imagen de otro sitio. La carpeta es el torneo, no la cuenta.
ALTER TABLE public.tournaments ADD COLUMN IF NOT EXISTS image_path text;
ALTER TABLE public.tournaments DROP CONSTRAINT IF EXISTS tournaments_image_path_check;
ALTER TABLE public.tournaments ADD CONSTRAINT tournaments_image_path_check
  CHECK (image_path ~ ('^' || id::text || '/[0-9a-f-]{36}$'));

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('tournament-images', 'tournament-images', true, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- El bucket público sirve cada imagen por su dirección sin necesitar una política de
-- lectura. Así nadie puede listar las de los torneos privados.
DROP POLICY IF EXISTS "organizers upload tournament images" ON storage.objects;
CREATE POLICY "organizers upload tournament images" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'tournament-images'
  AND (storage.foldername(name))[1] IN (
    SELECT t.id::text FROM public.tournaments t
    WHERE (t.owner_id = auth.uid() AND public.is_organizer()) OR public.is_super_admin()
  )
);

-- Por autor y no por torneo, para poder borrar el archivo de un torneo ya eliminado.
-- Storage necesita SELECT para borrar.
DROP POLICY IF EXISTS "authors read tournament images" ON storage.objects;
CREATE POLICY "authors read tournament images" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'tournament-images' AND (owner_id = auth.uid()::text OR public.is_super_admin()));
DROP POLICY IF EXISTS "authors delete tournament images" ON storage.objects;
CREATE POLICY "authors delete tournament images" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'tournament-images' AND (owner_id = auth.uid()::text OR public.is_super_admin()));

ALTER TABLE public.admin_audit_log DROP CONSTRAINT IF EXISTS admin_audit_log_action_check;
ALTER TABLE public.admin_audit_log ADD CONSTRAINT admin_audit_log_action_check CHECK (action = ANY (ARRAY[
  'account.created', 'account.role_chosen', 'account.updated', 'account.role_changed',
  'account.deleted', 'account.closed', 'account.suspended', 'account.unsuspended',
  'tournament.created', 'tournament.finished', 'tournament.deleted', 'tournament.image_changed',
  'event.created', 'event.updated', 'event.finished', 'event.deleted', 'event.hidden',
  'event.shown', 'event.image_removed',
  'venue.created', 'venue.updated', 'venue.deleted', 'venue.hidden', 'venue.shown'
]));

-- Cambia o quita (path nulo) la imagen. Devuelve la ruta anterior para que el cliente
-- borre ese archivo. Queda registrado si lo hace alguien distinto de quien organiza.
CREATE OR REPLACE FUNCTION public.set_tournament_image(tournament_id uuid, path text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  previous public.tournaments%rowtype;
begin
  if not public.is_tournament_owner($1) or not exists (
    select from public.profiles p where p.id = auth.uid() and p.suspended_at is null
  ) then raise exception 'tournament_forbidden'; end if;
  select t.* into previous from public.tournaments t where t.id = $1 for update;
  if not found then raise exception 'tournament_forbidden'; end if;
  update public.tournaments t set image_path = $2 where t.id = $1;
  if previous.owner_id <> auth.uid() and previous.image_path is distinct from $2 then
    perform event_internal.audit('tournament.image_changed', previous.id, previous.name,
      previous.owner_id);
  end if;
  return previous.image_path;
end;
$$;
REVOKE ALL ON FUNCTION public.set_tournament_image(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_tournament_image(uuid, text) TO authenticated;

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
    'imagePath', t.image_path,
    'eventImagePath', (select e.image_path from public.events e where e.id = t.event_id),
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
