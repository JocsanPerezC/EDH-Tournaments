-- Parejas fijas en Dual Commander (docs/decisions/0025-parejas-fijas.md).
--
-- 1) `tournaments.fixed_pairs`: la misma pareja juega junta todo el torneo y comparte su puesto. Los
--    torneos que ya existen siguen igual, y los Dual Commander con parejas que cambian también.
-- 2) `players.pair_id`: lo comparten las dos personas de una pareja. Una vez que juegan, no se
--    separan. `save_player_pairs` arma o separa varias en una sola orden.
-- 3) La pareja que descansa es una mesa de solo ellas dos, con victoria y los puntos de quienes
--    ganaron. La anota la web al terminar la ronda, o complete_expired_rounds si se cierra sola.
-- 4) Los puestos se cuentan por pareja. Las tres funciones que los calculaban repetían las mismas
--    consultas: ahora usan event_internal.tournament_totals.
--
-- Requiere 20270121120000_mesas_libres.sql y las anteriores. Redefine completas, a partir de su
-- última versión: tournament_snapshot, get_my_tournament_table, complete_expired_rounds,
-- get_my_player_statistics, get_my_player_tournament_results y get_public_profile. La web y la app
-- funcionan antes y después de aplicarla; mientras falte, la web no ofrece las parejas fijas.

BEGIN;

ALTER TABLE public.tournaments ADD COLUMN IF NOT EXISTS fixed_pairs boolean NOT NULL DEFAULT false;
ALTER TABLE public.tournaments DROP CONSTRAINT IF EXISTS tournaments_fixed_pairs_check;
ALTER TABLE public.tournaments ADD CONSTRAINT tournaments_fixed_pairs_check
  CHECK (NOT fixed_pairs OR (format = 'Dual Commander' AND event_id IS NULL AND NOT free_tables));

ALTER TABLE public.players ADD COLUMN IF NOT EXISTS pair_id uuid;
CREATE INDEX IF NOT EXISTS players_pair_id_idx ON public.players (pair_id) WHERE pair_id IS NOT NULL;

-- Una pareja son dos personas del mismo torneo. El torneo queda tomado mientras se arma: si dos
-- pantallas eligen a la misma persona a la vez, la segunda espera y ve lo que hizo la primera.
CREATE OR REPLACE FUNCTION event_internal.guard_pair() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  if tg_op = 'UPDATE' then
    if new.pair_id is not distinct from old.pair_id then
      return new;
    end if;
    if old.pair_id is not null and exists (
      select from public.pod_players seat where seat.player_id = old.id
    ) then
      raise exception 'Pair already played';
    end if;
  end if;
  if new.pair_id is null then
    return new;
  end if;
  perform from public.tournaments where id = new.tournament_id and fixed_pairs for update;
  if not found then
    raise exception 'Tournament has no fixed pairs';
  end if;
  if exists (
    select from public.players other
    where other.pair_id = new.pair_id and other.id <> new.id
      and other.tournament_id <> new.tournament_id
  ) or (
    select count(*) from public.players other
    where other.pair_id = new.pair_id and other.id <> new.id
  ) > 1 then
    raise exception 'A pair is two players';
  end if;
  return new;
end;
$$;
REVOKE ALL ON FUNCTION event_internal.guard_pair() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_pair ON public.players;
CREATE TRIGGER guard_pair BEFORE INSERT OR UPDATE OF pair_id ON public.players
  FOR EACH ROW EXECUTE FUNCTION event_internal.guard_pair();

-- Con los permisos de quien llama: las políticas solo dejan cambiar jugadores de un torneo propio.
CREATE OR REPLACE FUNCTION public.save_player_pairs(p_tournament_id uuid, p_pairs jsonb) RETURNS void
    LANGUAGE sql SECURITY INVOKER SET search_path TO 'public' AS $$
  update public.players player
  set pair_id = item.pair
  from jsonb_to_recordset(p_pairs) as item(player uuid, pair uuid)
  where player.id = item.player and player.tournament_id = p_tournament_id;
$$;
REVOKE ALL ON FUNCTION public.save_player_pairs(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_player_pairs(uuid, jsonb) TO authenticated;

-- La «mesa» de una pareja que descansa.
CREATE OR REPLACE FUNCTION event_internal.is_bye(p_pod_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SET search_path TO 'public' AS $$
  select exists (
    select from public.pods pod
    join public.rounds round on round.id = pod.round_id
    join public.tournaments tournament on tournament.id = round.tournament_id
    where pod.id = p_pod_id and tournament.fixed_pairs
      and (select count(*) from public.pod_players seat where seat.pod_id = pod.id) = 2
  );
$$;
REVOKE ALL ON FUNCTION event_internal.is_bye(uuid) FROM PUBLIC, anon, authenticated;

-- Lo que vale una victoria para quien descansa: la misma regla que byePoints en src/domain/pairs.ts.
CREATE OR REPLACE FUNCTION event_internal.bye_points(p_tournament_id uuid, p_round_number integer) RETURNS integer
    LANGUAGE sql STABLE SET search_path TO 'public' AS $$
  select coalesce((
    select max(result.points)
    from public.rounds round
    join public.pods pod on pod.round_id = round.id
    join public.pod_results result on result.pod_id = pod.id and result.outcome = 'win'
    where round.tournament_id = p_tournament_id and round.number <= p_round_number
      and not event_internal.is_bye(pod.id)
    group by round.number
    order by round.number desc
    limit 1
  ), (
    -- Nadie ha ganado todavía: lo que se dio en los empates de esta ronda.
    select max(result.points)
    from public.rounds round
    join public.pods pod on pod.round_id = round.id
    join public.pod_results result on result.pod_id = pod.id
    where round.tournament_id = p_tournament_id and round.number = p_round_number
      and not event_internal.is_bye(pod.id) and result.points > 0
  ), 1);
$$;
REVOKE ALL ON FUNCTION event_internal.bye_points(uuid, integer) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.complete_expired_rounds() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  completed_count integer;
begin
  with expired_rounds as (
    update public.rounds
    set status = 'completada',
        ended_at = started_at + interval '48 hours'
    where status = 'activa'
      and started_at <= now() - interval '48 hours'
    returning id, tournament_id, number
  ), completed_results as (
    insert into public.pod_results (pod_id, player_id, position, kills, is_dead, points, outcome)
    select pod.id, pod_player.player_id, null, 0, false,
      case when event_internal.is_bye(pod.id)
        then event_internal.bye_points(round.tournament_id, round.number) else 1 end,
      case when event_internal.is_bye(pod.id)
        then 'win' else 'draw' end::public.pod_result_outcome
    from expired_rounds round
    join public.pods pod on pod.round_id = round.id
    join public.pod_players pod_player on pod_player.pod_id = pod.id
    on conflict (pod_id, player_id) do nothing
    returning pod_id
  )
  select count(*) into completed_count from expired_rounds;

  return completed_count;
end;
$$;
REVOKE ALL ON FUNCTION public.complete_expired_rounds() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_expired_rounds() TO service_role;

-- Lo que lleva cada jugador en esos torneos y su puesto, con el orden de compareStandings
-- (src/domain/scoring.ts). Con parejas fijas el puesto es de la pareja: suma las kills y la primera
-- sangre de los dos, y player_count cuenta parejas.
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
    left join public.pod_results own_result on own_result.player_id = own.player_id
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

CREATE OR REPLACE FUNCTION public.get_my_player_statistics() RETURNS TABLE(tournaments_played integer, rounds_played integer, wins integer, losses integer, draws integer, points integer, kills integer, podiums integer)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
#variable_conflict use_column
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role::text = 'player') then
    raise exception 'Only player accounts can view player statistics';
  end if;

  return query
    with linked_entries as (
      select p.id as player_id, p.tournament_id from public.players p where p.profile_id = auth.uid()
    ),
    totals as (
      select * from event_internal.tournament_totals(array(select tournament_id from linked_entries))
    ),
    finished_ranks as (
      select totals.tournament_id, totals.player_id, totals.position
      from totals
      join public.tournaments tournament on tournament.id = totals.tournament_id
      where tournament.status = 'finalizado' or (select count(*) from public.rounds round where round.tournament_id = tournament.id and round.status = 'completada') >= tournament.planned_rounds
    )
    select count(entry.player_id)::integer, coalesce(sum(totals.rounds_played), 0)::integer,
      coalesce(sum(totals.wins), 0)::integer, coalesce(sum(totals.losses), 0)::integer,
      coalesce(sum(totals.draws), 0)::integer, coalesce(sum(totals.points), 0)::integer,
      coalesce(sum(totals.kills), 0)::integer, (count(rank.position) filter (where rank.position <= 3))::integer
    from linked_entries entry
    left join totals on totals.tournament_id = entry.tournament_id and totals.player_id = entry.player_id
    left join finished_ranks rank on rank.tournament_id = entry.tournament_id and rank.player_id = entry.player_id;
end;
$$;
REVOKE ALL ON FUNCTION public.get_my_player_statistics() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_player_statistics() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_my_player_tournament_results() RETURNS TABLE(tournament_id uuid, name text, format text, public_slug text, created_at timestamp with time zone, player_count integer, "position" integer, is_final boolean, rounds_played integer, wins integer, losses integer, draws integer, points integer, kills integer)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
#variable_conflict use_column
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role::text = 'player') then
    raise exception 'Only player accounts can view player statistics';
  end if;

  return query
    with linked_entries as (
      select p.id as player_id, p.tournament_id from public.players p where p.profile_id = auth.uid()
    ),
    totals as (
      select * from event_internal.tournament_totals(array(select tournament_id from linked_entries))
    )
    select tournament.id, tournament.name, tournament.format, tournament.public_slug, tournament.created_at,
      totals.player_count, totals.position,
      (tournament.status = 'finalizado' or (select count(*) from public.rounds round where round.tournament_id = tournament.id and round.status = 'completada') >= tournament.planned_rounds),
      totals.rounds_played, totals.wins, totals.losses, totals.draws, totals.points, totals.kills
    from linked_entries entry
    join public.tournaments tournament on tournament.id = entry.tournament_id
    join totals on totals.tournament_id = entry.tournament_id and totals.player_id = entry.player_id
    order by tournament.created_at desc;
end;
$$;
REVOKE ALL ON FUNCTION public.get_my_player_tournament_results() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_player_tournament_results() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_public_profile(p_nickname text) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  with target as (
    select profile.id, profile.nickname, profile.avatar_url, profile.created_at
    from public.profiles profile
    where lower(profile.nickname) = lower(trim(p_nickname))
      and public.is_active_player(profile.id)
      and (
        profile.id = auth.uid()
        or profile.profile_visibility = 'public'
        or (profile.profile_visibility = 'friends'
          and public.friend_relation(auth.uid(), profile.id) = 'friends')
      )
  ),
  -- Solo inscripciones en torneos públicos.
  linked_entries as (
    select player.id as player_id, player.tournament_id, player.deck_name, player.deck_url,
      player.deck_commander, player.deck_commander_image, player.deck_colors
    from public.players player
    join target on target.id = player.profile_id
    join public.tournaments tournament on tournament.id = player.tournament_id
    where tournament.is_public
  ),
  totals as (
    select * from event_internal.tournament_totals(array(select tournament_id from linked_entries))
  ),
  history as (
    select tournament.id, tournament.name, tournament.format, tournament.public_slug, tournament.created_at,
      totals.player_count, totals.position,
      (tournament.status = 'finalizado' or (select count(*) from public.rounds round where round.tournament_id = tournament.id and round.status = 'completada') >= tournament.planned_rounds) as is_final,
      totals.rounds_played, totals.wins, totals.losses, totals.draws, totals.points, totals.kills,
      entry.deck_name, entry.deck_url, entry.deck_commander, entry.deck_commander_image, entry.deck_colors
    from linked_entries entry
    join public.tournaments tournament on tournament.id = entry.tournament_id
    join totals on totals.tournament_id = entry.tournament_id and totals.player_id = entry.player_id
  ),
  recent as (
    select tournament.name as tournament_name, tournament.free_tables, round.number as round_number, result.outcome::text as outcome,
      result.points, case when tournament.tracks_kills then result.kills else 0 end as kills,
      coalesce(round.ended_at, round.started_at, tournament.created_at) as played_at
    from linked_entries entry
    join public.pod_results result on result.player_id = entry.player_id
    join public.pods pod on pod.id = result.pod_id
    join public.rounds round on round.id = pod.round_id
    join public.tournaments tournament on tournament.id = round.tournament_id
    where result.outcome is not null
    order by played_at desc, round.number desc
    limit 5
  ),
  won_tables as (
    select result.win_method, tournament.tracks_win_method, tournament.win_methods,
      table_round.status as round_status,
      case
        when table_pod.finished_at is not null
          and table_round.started_at is not null
          and table_pod.finished_at >= table_round.started_at
        then extract(epoch from (table_pod.finished_at - table_round.started_at))
      end as seconds,
      (select count(*) from public.pod_players seat where seat.pod_id = table_pod.id)
        = (select count(*) from public.pod_results other where other.pod_id = table_pod.id and other.outcome is not null)
        as complete
    from linked_entries entry
    join public.pod_results result on result.player_id = entry.player_id and result.outcome = 'win'
    join public.pods table_pod on table_pod.id = result.pod_id
    join public.rounds table_round on table_round.id = table_pod.round_id
    join public.tournaments tournament on tournament.id = table_round.tournament_id
  ),
  method_counts as (
    select win_method, count(*)::integer as wins, round(avg(seconds))::integer as average_seconds
    from won_tables
    where tracks_win_method
      and win_method is not null
      and win_method = any (win_methods)
      and round_status = 'completada'
    group by win_method
  )
  select jsonb_build_object(
    'nickname', target.nickname,
    'avatarUrl', target.avatar_url,
    'memberSince', target.created_at,
    'history', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', h.id, 'name', h.name, 'format', h.format, 'publicSlug', h.public_slug,
        'createdAt', h.created_at, 'playerCount', h.player_count, 'position', h.position,
        'isFinal', h.is_final, 'roundsPlayed', h.rounds_played, 'wins', h.wins,
        'losses', h.losses, 'draws', h.draws, 'points', h.points, 'kills', h.kills,
        'deck', case when h.deck_name is null then null else jsonb_build_object(
          'name', h.deck_name, 'url', h.deck_url, 'commander', h.deck_commander,
          'commanderImage', h.deck_commander_image, 'colors', h.deck_colors
        ) end
      ) order by h.created_at desc)
      from history h
    ), '[]'::jsonb),
    'recent', coalesce((
      select jsonb_agg(jsonb_build_object(
        'tournamentName', r.tournament_name, 'freeTables', r.free_tables, 'roundNumber', r.round_number,
        'outcome', r.outcome, 'points', r.points, 'kills', r.kills
      ) order by r.played_at desc, r.round_number desc)
      from recent r
    ), '[]'::jsonb),
    'winTimes', (
      select jsonb_build_object(
        'timedWins', count(*),
        'averageSeconds', round(avg(w.seconds)),
        'fastestSeconds', round(min(w.seconds))
      )
      from won_tables w
      where w.complete and w.seconds is not null
    ),
    'winMethods', coalesce((
      select jsonb_agg(jsonb_build_object(
        'method', m.win_method, 'wins', m.wins, 'averageSeconds', m.average_seconds
      ))
      from method_counts m
    ), '[]'::jsonb),
    'decks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', d.name, 'url', d.url, 'commander', d.commander_name,
        'commanderImage', d.commander_image, 'colors', d.color_identity
      ) order by d.created_at desc)
      from public.decks d where d.profile_id = target.id
    ), '[]'::jsonb)
  )
  from target;
$$;
REVOKE ALL ON FUNCTION public.get_public_profile(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_profile(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION event_internal.tournament_snapshot(t public.tournaments, with_identity boolean) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select jsonb_build_object(
    'id', t.id, 'name', t.name, 'format', t.format, 'information', t.information, 'plannedRounds', t.planned_rounds, 'freeTables', t.free_tables, 'fixedPairs', t.fixed_pairs,
    'status', t.status, 'isPublic', t.is_public, 'publicSlug', t.public_slug,
    'maxPlayers', t.max_players, 'maxTables', t.max_tables,
    'eventId', t.event_id, 'eventDate', t.event_date, 'eventStartsAt', t.event_starts_at,
    'eventNumber', t.event_number,
    'venueId', (select v.id from event_internal.published_venues v
      where v.id = coalesce(t.venue_id, (select e.venue_id from public.events e where e.id = t.event_id))),
    'venuePlace', (select jsonb_build_object('name', v.name, 'canton', v.info -> 'canton',
        'province', v.info -> 'province', 'country', v.info -> 'country')
      from event_internal.published_venues v
      where v.id = coalesce(t.venue_id, (select e.venue_id from public.events e where e.id = t.event_id))),
    'imagePath', t.image_path, 'winnersImagePath', t.winners_image_path,
    'eventImagePath', (select e.image_path from public.events e where e.id = t.event_id),
    'companionUrl', t.companion_url,
    'eventCompanionUrl', (select e.companion_url from public.events e where e.id = t.event_id),
    'tracksKills', t.tracks_kills, 'tracksFirstBlood', t.tracks_first_blood,
    'tracksWinMethod', t.tracks_win_method, 'winMethods', to_jsonb(t.win_methods),
    'maxBracket', t.max_bracket, 'ruleTags', to_jsonb(t.rule_tags),
    'tieBreakers', to_jsonb(t.tie_breakers),
    'players', coalesce((select jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.name, 'active', p.is_active, 'tieBreaker', p.tie_breaker,
      'avatarUrl', p.avatar_url, 'pairId', p.pair_id,
      -- Un identificador por evento sin exponer el UUID de la cuenta.
      'profileId', case when with_identity and p.profile_id is not null then
        encode(sha256(uuid_send(t.event_id) || uuid_send(p.profile_id)), 'hex') end,
      -- Con sesión: tiene cuenta de jugador, así que su nombre abre su ficha.
      'hasAccount', auth.uid() is not null and p.profile_id is not null
        and public.is_active_player(p.profile_id),
      'deck', case when p.deck_name is null then null else jsonb_build_object(
        'name', p.deck_name, 'url', p.deck_url, 'commander', p.deck_commander,
        'commanderImage', p.deck_commander_image, 'colors', p.deck_colors
      ) end
    ) order by p.name) from players p where p.tournament_id = t.id), '[]'::jsonb),
    'rounds', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'number', r.number, 'status', r.status, 'seed', r.seed, 'startedAt', r.started_at, 'endedAt', r.ended_at, 'pods', coalesce((select jsonb_agg(jsonb_build_object('id', po.id, 'number', po.number, 'finishedAt', po.finished_at, 'playerIds', coalesce((select jsonb_agg(pp.player_id order by pp.player_id) from pod_players pp where pp.pod_id = po.id), '[]'::jsonb), 'results', coalesce((select jsonb_agg(jsonb_build_object('playerId', pr.player_id, 'points', pr.points, 'kills', pr.kills, 'firstBlood', pr.first_blood, 'outcome', pr.outcome, 'winMethod', pr.win_method) order by pr.player_id) from pod_results pr where pr.pod_id = po.id), '[]'::jsonb)) order by po.number) from pods po where po.round_id = r.id), '[]'::jsonb)) order by r.number) from rounds r where r.tournament_id = t.id), '[]'::jsonb),
    'createdAt', t.created_at
  );
$$;
REVOKE ALL ON FUNCTION event_internal.tournament_snapshot(public.tournaments, boolean) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_my_tournament_table(p_tournament_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  account uuid := public.require_player();
  me uuid;
  my_pair uuid;
  answer jsonb;
begin
  select p.id, p.pair_id into me, my_pair
  from public.players p
  join public.tournaments t on t.id = p.tournament_id
  where p.tournament_id = p_tournament_id and p.profile_id = account and t.status = 'activo';
  if me is null then
    return null;
  end if;

  select jsonb_build_object(
    'id', t.id, 'name', t.name, 'format', t.format, 'freeTables', t.free_tables, 'fixedPairs', t.fixed_pairs,
    'tracksKills', t.tracks_kills, 'tracksFirstBlood', t.tracks_first_blood,
    'winMethods', case when t.tracks_win_method then to_jsonb(t.win_methods) else '[]'::jsonb end,
    'me', me,
    'players', (
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'pairId', p.pair_id, 'hasAccount', p.profile_id is not null,
        'commander', p.deck_commander, 'commanderImage', p.deck_commander_image
      ) order by p.name)
      from public.players p
      where p.tournament_id = t.id and p.is_active
    ),
    'table', (
      select jsonb_build_object(
        'podId', pod.id, 'round', r.number, 'number', pod.number,
        'playerIds', (
          -- Con parejas fijas, primero la de quien pregunta: la app lo pone junto a su pareja.
          select jsonb_agg(
            seat.player_id
            order by (p.pair_id is not distinct from my_pair) desc, p.pair_id, seat.player_id
          )
          from public.pod_players seat
          join public.players p on p.id = seat.player_id
          where seat.pod_id = pod.id
        ),
        'saved', (select count(*) from public.pod_players seat where seat.pod_id = pod.id)
          = (select count(*) from public.pod_results result
             where result.pod_id = pod.id and result.outcome is not null),
        'reported', exists (
          select from public.pod_reports report
          where report.pod_id = pod.id and report.status <> 'discarded'
        )
      )
      from public.rounds r
      join public.pods pod on pod.round_id = r.id
      join public.pod_players mine on mine.pod_id = pod.id and mine.player_id = me
      where r.tournament_id = t.id and r.status = 'activa'
        and not event_internal.is_bye(pod.id)
      order by r.number desc
      limit 1
    )
  ) into answer
  from public.tournaments t
  where t.id = p_tournament_id;
  return answer;
end;
$$;
REVOKE ALL ON FUNCTION public.get_my_tournament_table(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_tournament_table(uuid) TO authenticated, service_role;

COMMIT;
