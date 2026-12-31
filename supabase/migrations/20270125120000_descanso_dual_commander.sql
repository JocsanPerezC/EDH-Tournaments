-- El descanso en Dual Commander cuando las parejas cambian (docs/decisions/0025-parejas-fijas.md).
--
-- Dual Commander se juega dos contra dos: cada mesa es de cuatro y, si sobran dos personas, descansan
-- con victoria. Con parejas fijas ya era así; ahora también si cambian. Una mesa donde se juega
-- siempre es de tres o más, así que el descanso se reconoce por ser de dos personas:
--
-- 1) event_internal.is_bye deja de exigir parejas fijas. Con eso la cuentan bien bye_points,
--    complete_expired_rounds y get_my_tournament_table, que no cambian.
-- 2) event_internal.tournament_totals, redefinida completa desde 20270122120000, no cuenta como
--    rivales a quienes descansaron juntos.
--
-- Requiere 20270122120000_parejas_fijas.sql. No cambia lo ya jugado. La web funciona antes y después
-- de aplicarla; mientras falte, Life Counter mostraría el descanso como una mesa.

BEGIN;

-- La «mesa» de quienes descansan. La misma regla que isBye en src/domain/pairs.ts.
CREATE OR REPLACE FUNCTION event_internal.is_bye(p_pod_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SET search_path TO 'public' AS $$
  select (select count(*) from public.pod_players seat where seat.pod_id = p_pod_id) = 2;
$$;
REVOKE ALL ON FUNCTION event_internal.is_bye(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION event_internal.tournament_totals(p_tournaments uuid[]) RETURNS TABLE(tournament_id uuid, player_id uuid, rounds_played integer, wins integer, losses integer, draws integer, points integer, kills integer, "position" integer, player_count integer)
    LANGUAGE sql STABLE SET search_path TO 'public' AS $$
  with complete_pods as (
    select pod.id as pod_id
    from public.pods pod
    join public.rounds round on round.id = pod.round_id
    where round.tournament_id = any (p_tournaments)
      and (select count(*) from public.pod_players seat where seat.pod_id = pod.id)
        = (select count(*) from public.pod_results result where result.pod_id = pod.id and result.outcome is not null)
  ),
  all_totals as (
    select p.tournament_id, p.id as player_id,
      case when tournament.fixed_pairs then coalesce(p.pair_id, p.id) else p.id end as unit,
      count(pr.pod_id)::integer as rounds_played,
      count(*) filter (where pr.outcome = 'win' and cp.pod_id is not null)::integer as wins,
      count(*) filter (where pr.outcome = 'loss' and cp.pod_id is not null)::integer as losses,
      count(*) filter (where pr.outcome = 'draw' and cp.pod_id is not null)::integer as draws,
      coalesce(sum(pr.points), 0)::integer as points,
      coalesce(sum(case when tournament.tracks_kills then pr.kills else 0 end), 0)::integer as kills,
      coalesce(sum(case when tournament.tracks_first_blood and pr.first_blood then 1 else 0 end), 0)::integer as first_bloods,
      avg(event_internal.table_milliseconds(round.started_at, pod.finished_at))
        filter (where pr.outcome = 'win' and cp.pod_id is not null) as win_time,
      tournament.tie_breakers, tournament.free_tables
    from public.players p
    join public.tournaments tournament on tournament.id = p.tournament_id
    left join public.pod_results pr on pr.player_id = p.id
    left join complete_pods cp on cp.pod_id = pr.pod_id
    left join public.pods pod on pod.id = pr.pod_id
    left join public.rounds round on round.id = pod.round_id
    where p.tournament_id = any (p_tournaments)
    group by p.tournament_id, p.id, tournament.id
  ),
  opponent_strength as (
    select own.tournament_id, own.player_id, coalesce(avg(opponent.points), 0) as value
    from all_totals own
    -- Quienes descansan juntos no se enfrentaron.
    left join public.pod_results own_result on own_result.player_id = own.player_id
      and not event_internal.is_bye(own_result.pod_id)
    left join public.pod_results opponent_result on opponent_result.pod_id = own_result.pod_id and opponent_result.player_id <> own.player_id
    left join all_totals opponent on opponent.tournament_id = own.tournament_id
      and opponent.player_id = opponent_result.player_id and opponent.unit <> own.unit
    group by own.tournament_id, own.player_id
  ),
  -- Una fila por puesto: cada persona o, con parejas fijas, cada pareja.
  units as (
    select totals.tournament_id, totals.unit, totals.tie_breakers, totals.free_tables,
      max(totals.points) as points, max(totals.wins) as wins, max(totals.losses) as losses,
      max(totals.draws) as draws, sum(totals.kills)::integer as kills,
      sum(totals.first_bloods)::integer as first_bloods,
      max(totals.win_time) as win_time, max(strength.value) as strength
    from all_totals totals
    join opponent_strength strength on strength.tournament_id = totals.tournament_id and strength.player_id = totals.player_id
    group by totals.tournament_id, totals.unit, totals.tie_breakers, totals.free_tables
  ),
  ranks as (
    select units.tournament_id, units.unit,
      (rank() over (partition by units.tournament_id order by units.points desc,
        -- En mesas libres solo cuentan los puntos: con los mismos, comparten el puesto.
        case when units.free_tables then '{}'::numeric[] else array[units.wins, units.draws, -units.losses,
          case when units.wins + units.losses + units.draws > 0 then (units.wins + units.draws * 0.5) / (units.wins + units.losses + units.draws) else 0 end]
          || event_internal.tie_key(units.tie_breakers, units.kills, units.strength,
            units.win_time, units.first_bloods) end desc))::integer as position,
      (count(*) over (partition by units.tournament_id))::integer as player_count
    from units
  )
  select totals.tournament_id, totals.player_id, totals.rounds_played, totals.wins, totals.losses,
    totals.draws, totals.points, totals.kills, ranks.position, ranks.player_count
  from all_totals totals
  join ranks on ranks.tournament_id = totals.tournament_id and ranks.unit = totals.unit;
$$;
REVOKE ALL ON FUNCTION event_internal.tournament_totals(uuid[]) FROM PUBLIC, anon, authenticated;

COMMIT;
