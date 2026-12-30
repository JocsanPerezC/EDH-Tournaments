-- El mazo del torneo y su enlace (docs/decisions/0005-mazos.md).
--
-- 1) El mazo queda fijo cuando empieza la primera ronda en la que juega esa persona, no la primera
--    del torneo: quien se une con el torneo en marcha todavía puede elegirlo.
-- 2) El enlace de Moxfield o Archidekt es opcional. Si se pone, la regla de siempre lo revisa.
--
-- Requiere 20261102170000_mazo_por_torneo.sql. set_my_tournament_deck y get_my_player_tournaments
-- ya preguntan aquí, así que no cambian.

BEGIN;

-- ¿La cuenta que pregunta ya no puede cambiar su mazo en este torneo?
CREATE OR REPLACE FUNCTION public.tournament_deck_locked(p_tournament_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1 from public.tournaments t
    where t.id = p_tournament_id and t.status = 'finalizado'
  ) or exists (
    select 1
    from public.players p
    join public.pod_players pp on pp.player_id = p.id
    join public.pods po on po.id = pp.pod_id
    join public.rounds r on r.id = po.round_id
    where p.tournament_id = p_tournament_id
      and p.profile_id = auth.uid()
      and (r.status <> 'borrador' or r.started_at is not null)
  );
$$;

ALTER TABLE public.decks ALTER COLUMN url DROP NOT NULL;

COMMIT;
