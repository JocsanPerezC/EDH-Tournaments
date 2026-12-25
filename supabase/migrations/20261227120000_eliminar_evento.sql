-- Eliminar un evento finalizado con sus jornadas (docs/decisions/0012-eventos.md).
-- Requiere 20261223120000_eventos.sql. La sede y los perfiles se conservan.

CREATE OR REPLACE FUNCTION public.delete_event(event_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  series public.events%rowtype;
begin
  -- El mismo bloqueo que save_event, cancel_event_date y el proceso automático.
  select s.* into series from public.events s
  join public.profiles p on p.id = s.owner_id and p.suspended_at is null
  where s.id = $1 and s.owner_id = auth.uid() and public.is_organizer()
  for update of s;
  if not found then raise exception 'event_forbidden'; end if;
  if series.status <> 'ended' then raise exception 'event_not_ended'; end if;

  -- Mismo orden que delete_tournament.
  delete from public.pod_results pr
  using public.pods po, public.rounds r, public.tournaments t
  where pr.pod_id = po.id and po.round_id = r.id and r.tournament_id = t.id and t.event_id = $1;

  delete from public.pod_players pp
  using public.pods po, public.rounds r, public.tournaments t
  where pp.pod_id = po.id and po.round_id = r.id and r.tournament_id = t.id and t.event_id = $1;

  delete from public.pods po
  using public.rounds r, public.tournaments t
  where po.round_id = r.id and r.tournament_id = t.id and t.event_id = $1;

  delete from public.rounds r
  using public.tournaments t where r.tournament_id = t.id and t.event_id = $1;

  delete from public.players p
  using public.tournaments t where p.tournament_id = t.id and t.event_id = $1;

  -- Las jornadas, sus invitaciones y las excepciones se borran en cascada.
  delete from public.events s where s.id = $1;
end;
$$;
REVOKE ALL ON FUNCTION public.delete_event(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_event(uuid) TO authenticated;
