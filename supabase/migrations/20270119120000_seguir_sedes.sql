-- Seguir sedes: cada jugador elige las suyas (docs/decisions/0022-seguir-sedes.md).
--
-- 1) `venue_follows` guarda una fila por jugador y sede. Nadie la lee directo: todo pasa por
--    funciones. Solo se siguen sedes públicas; si una deja de serlo, no sale mientras tanto.
-- 2) Quien administra una sede sabe cuántos la siguen, nunca quiénes.
-- 3) get_my_last_event da el último evento en que se inscribió la cuenta, para su Inicio.
--
-- Requiere 20270118120000_orden_de_desempate.sql (event_internal.summary),
-- 20270115120000_amigos.sql (require_player, is_active_player) y
-- 20270107120000_imagen_de_sede.sql (published_venues). No redefine nada.

BEGIN;

CREATE TABLE IF NOT EXISTS public.venue_follows (
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, venue_id)
);
CREATE INDEX IF NOT EXISTS venue_follows_venue_idx ON public.venue_follows (venue_id);

ALTER TABLE public.venue_follows ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.venue_follows FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.venue_follows TO service_role;

-- Sigue o deja de seguir una sede. Devuelve si quedó siguiéndola: falso también si no es pública.
CREATE OR REPLACE FUNCTION public.set_venue_follow(p_venue_id uuid, p_follow boolean) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  me uuid := public.require_player();
begin
  if not coalesce(p_follow, false) then
    delete from public.venue_follows f where f.profile_id = me and f.venue_id = p_venue_id;
    return false;
  end if;
  if not exists (select from event_internal.published_venues v where v.id = p_venue_id) then
    return false;
  end if;
  insert into public.venue_follows(profile_id, venue_id) values (me, p_venue_id)
  on conflict do nothing;
  return true;
end;
$$;
REVOKE ALL ON FUNCTION public.set_venue_follow(uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_venue_follow(uuid, boolean) TO authenticated;

-- Las sedes que sigue la cuenta y siguen siendo públicas, primero la última.
CREATE OR REPLACE FUNCTION public.get_followed_venues() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select coalesce(jsonb_agg(v.info order by f.created_at desc, v.id), '[]'::jsonb)
  from public.venue_follows f
  join event_internal.published_venues v on v.id = f.venue_id
  where f.profile_id = auth.uid() and public.is_active_player(f.profile_id);
$$;
REVOKE ALL ON FUNCTION public.get_followed_venues() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_followed_venues() TO authenticated;

-- Cuántos jugadores activos siguen cada sede propia; las que no sigue nadie no salen.
CREATE OR REPLACE FUNCTION public.get_venue_followers() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select coalesce(jsonb_object_agg(mine.venue_id, mine.total), '{}'::jsonb)
  from (
    select f.venue_id, count(*) as total
    from public.venue_follows f
    join public.venues v on v.id = f.venue_id
    where v.owner_id = auth.uid() and public.is_active_player(f.profile_id)
    group by f.venue_id
  ) mine;
$$;
REVOKE ALL ON FUNCTION public.get_venue_followers() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_venue_followers() TO authenticated;

-- El evento de la última jornada en que se inscribió la cuenta, o nulo. Es el mismo resumen de
-- Explorar: la dirección de una sede privada no sale aquí; se ve en la página del evento.
CREATE OR REPLACE FUNCTION public.get_my_last_event() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select event_internal.summary(e)
  from public.players p
  join public.tournaments t on t.id = p.tournament_id
  join public.events e on e.id = t.event_id
  where p.profile_id = auth.uid() and public.is_active_player(p.profile_id)
  order by t.event_date desc, t.created_at desc
  limit 1;
$$;
REVOKE ALL ON FUNCTION public.get_my_last_event() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_last_event() TO authenticated;

COMMIT;
