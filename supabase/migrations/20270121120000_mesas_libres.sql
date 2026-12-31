-- Mesas libres: torneos sin rondas (docs/decisions/0024-mesas-libres.md).
--
-- 1) `tournaments.free_tables`: cada mesa empieza y termina por su cuenta. Por dentro, cada mesa es
--    una ronda propia con un solo pod: el número de ronda solo es consecutivo y el del pod es la mesa
--    donde se sientan. Así sirven los resultados, los envíos de Life Counter y las estadísticas.
-- 2) planned_rounds no se usa: vale 1000 para que nada dé el torneo por terminado antes de que lo
--    cierre quien organiza. Es FREE_TABLES_ROUNDS en src/domain/freeTables.ts.
-- 3) La clasificación es solo por puntos; con los mismos, comparten el puesto.
-- 4) Nadie puede estar en dos mesas a la vez, ni se arma una mesa en un torneo finalizado.
--
-- Requiere 20270120120000_mazo_hasta_jugar.sql y las anteriores. Redefine completas ocho funciones a
-- partir de su última versión y solo les agrega las mesas libres: get_my_player_statistics,
-- get_my_player_tournament_results, get_public_profile, get_my_recent_results, tournament_snapshot,
-- list_public_tournaments, get_my_player_tournaments y get_my_tournament_table. De paso,
-- get_my_recent_results y get_my_player_tournament_results dejan de estar abiertas a `anon`: sin
-- sesión siempre fallaban. Los torneos que ya
-- existen siguen por rondas, y la web y la app funcionan antes y después de aplicarla.

BEGIN;

ALTER TABLE public.tournaments ADD COLUMN IF NOT EXISTS free_tables boolean NOT NULL DEFAULT false;
-- Las jornadas de un evento siguen siendo por rondas.
ALTER TABLE public.tournaments DROP CONSTRAINT IF EXISTS tournaments_free_tables_check;
ALTER TABLE public.tournaments ADD CONSTRAINT tournaments_free_tables_check
  CHECK (NOT free_tables OR (planned_rounds = 1000 AND event_id IS NULL));

-- Una persona, una mesa. El torneo queda tomado mientras se sienta a alguien: si dos pantallas arman
-- a la vez, la segunda espera y ve lo que hizo la primera.
CREATE OR REPLACE FUNCTION event_internal.guard_free_table() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  target uuid;
begin
  select t.id into target
  from public.pods pod
  join public.rounds r on r.id = pod.round_id
  join public.tournaments t on t.id = r.tournament_id
  where pod.id = new.pod_id and t.free_tables and r.status = 'activa';
  if target is null then
    return new;
  end if;
  perform from public.tournaments where id = target for update;
  if exists (select from public.tournaments where id = target and status = 'finalizado') then
    raise exception 'Tournament is finished';
  end if;
  if exists (
    select from public.pod_players seat
    join public.pods pod on pod.id = seat.pod_id
    join public.rounds r on r.id = pod.round_id
    where seat.player_id = new.player_id and seat.pod_id <> new.pod_id
      and r.tournament_id = target and r.status = 'activa'
  ) then
    raise exception 'Player already seated at another table';
  end if;
  return new;
end;
$$;
REVOKE ALL ON FUNCTION event_internal.guard_free_table() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_free_table ON public.pod_players;
CREATE TRIGGER guard_free_table BEFORE INSERT OR UPDATE OF player_id, pod_id ON public.pod_players
  FOR EACH ROW EXECUTE FUNCTION event_internal.guard_free_table();

-- Lo mismo al volver a poner en juego una mesa terminada: su gente pudo sentarse ya en otra.
CREATE OR REPLACE FUNCTION event_internal.guard_free_table_reopened() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  finished boolean;
begin
  select t.status = 'finalizado' into finished
  from public.tournaments t
  where t.id = new.tournament_id and t.free_tables
  for update;
  if not found then
    return new;
  end if;
  if finished then
    raise exception 'Tournament is finished';
  end if;
  if exists (
    select from public.pod_players mine
    join public.pods my_pod on my_pod.id = mine.pod_id and my_pod.round_id = new.id
    join public.pod_players seat on seat.player_id = mine.player_id
    join public.pods pod on pod.id = seat.pod_id
    join public.rounds r on r.id = pod.round_id
    where r.id <> new.id and r.tournament_id = new.tournament_id and r.status = 'activa'
  ) then
    raise exception 'Player already seated at another table';
  end if;
  return new;
end;
$$;
REVOKE ALL ON FUNCTION event_internal.guard_free_table_reopened() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_free_table_reopened ON public.rounds;
CREATE TRIGGER guard_free_table_reopened BEFORE UPDATE OF status ON public.rounds
  FOR EACH ROW WHEN (new.status = 'activa' AND old.status <> 'activa')
  EXECUTE FUNCTION event_internal.guard_free_table_reopened();

CREATE OR REPLACE FUNCTION event_internal.tournament_snapshot(t public.tournaments, with_identity boolean) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select jsonb_build_object(
    'id', t.id, 'name', t.name, 'format', t.format, 'information', t.information, 'plannedRounds', t.planned_rounds, 'freeTables', t.free_tables,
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
      'avatarUrl', p.avatar_url,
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

CREATE OR REPLACE FUNCTION public.list_public_tournaments() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', t.id, 'name', t.name, 'format', t.format, 'publicSlug', t.public_slug,
    'createdAt', t.created_at, 'plannedRounds', t.planned_rounds, 'freeTables', t.free_tables, 'maxPlayers', t.max_players,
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

-- Devuelven una columna más, así que se crean de nuevo.
DROP FUNCTION IF EXISTS public.get_my_player_tournaments();
CREATE FUNCTION public.get_my_player_tournaments() RETURNS TABLE(tournament_id uuid, name text, format text, status public.tournament_status, public_slug text, planned_rounds integer, round_count integer, participant_name text, created_at timestamp with time zone, completed_round_count integer, deck_id uuid, deck_name text, deck_commander text, deck_commander_image text, deck_colors text, deck_locked boolean, free_tables boolean)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if not exists (
    select 1 from public.profiles where id = auth.uid() and role::text = 'player'
  ) then
    raise exception 'Only player accounts can view player tournaments';
  end if;

  return query
    select
      t.id,
      t.name,
      t.format,
      t.status,
      t.public_slug,
      t.planned_rounds,
      count(r.id)::integer,
      p.name,
      t.created_at,
      (count(r.id) filter (where r.status = 'completada'))::integer,
      p.deck_id,
      p.deck_name,
      p.deck_commander,
      p.deck_commander_image,
      p.deck_colors,
      public.tournament_deck_locked(t.id),
      t.free_tables
    from public.players p
    join public.tournaments t on t.id = p.tournament_id
    left join public.rounds r on r.tournament_id = t.id
    where p.profile_id = auth.uid()
    group by t.id, p.id
    order by t.status = 'activo' desc, t.created_at desc;
end;
$$;
REVOKE ALL ON FUNCTION public.get_my_player_tournaments() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_player_tournaments() TO authenticated, service_role;

DROP FUNCTION IF EXISTS public.get_my_recent_results(integer);
CREATE FUNCTION public.get_my_recent_results(p_limit integer DEFAULT 5) RETURNS TABLE(tournament_name text, round_number integer, outcome text, points integer, kills integer, free_tables boolean)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
#variable_conflict use_column
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role::text = 'player') then
    raise exception 'Only player accounts can view player statistics';
  end if;

  return query
    select tournament.name, round.number, result.outcome::text, result.points,
      case when tournament.tracks_kills then result.kills else 0 end, tournament.free_tables
    from public.players player
    join public.pod_results result on result.player_id = player.id
    join public.pods pod on pod.id = result.pod_id
    join public.rounds round on round.id = pod.round_id
    join public.tournaments tournament on tournament.id = round.tournament_id
    where player.profile_id = auth.uid() and result.outcome is not null
    order by coalesce(round.ended_at, round.started_at, tournament.created_at) desc, round.number desc
    limit least(greatest(coalesce(p_limit, 5), 1), 20);
end;
$$;
REVOKE ALL ON FUNCTION public.get_my_recent_results(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_recent_results(integer) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_my_tournament_table(p_tournament_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  account uuid := public.require_player();
  me uuid;
  answer jsonb;
begin
  select p.id into me
  from public.players p
  join public.tournaments t on t.id = p.tournament_id
  where p.tournament_id = p_tournament_id and p.profile_id = account and t.status = 'activo';
  if me is null then
    return null;
  end if;

  select jsonb_build_object(
    'id', t.id, 'name', t.name, 'format', t.format, 'freeTables', t.free_tables,
    'tracksKills', t.tracks_kills, 'tracksFirstBlood', t.tracks_first_blood,
    'winMethods', case when t.tracks_win_method then to_jsonb(t.win_methods) else '[]'::jsonb end,
    'me', me,
    'players', (
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'hasAccount', p.profile_id is not null,
        'commander', p.deck_commander, 'commanderImage', p.deck_commander_image
      ) order by p.name)
      from public.players p
      where p.tournament_id = t.id and p.is_active
    ),
    'table', (
      select jsonb_build_object(
        'podId', pod.id, 'round', r.number, 'number', pod.number,
        'playerIds', (
          select jsonb_agg(seat.player_id order by seat.player_id)
          from public.pod_players seat where seat.pod_id = pod.id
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
    linked_tournaments as (select distinct tournament_id from linked_entries),
    complete_pods as (
      select pod.id as pod_id
      from public.pods pod
      join public.rounds round on round.id = pod.round_id
      join linked_tournaments linked on linked.tournament_id = round.tournament_id
      where (select count(*) from public.pod_players seat where seat.pod_id = pod.id)
        = (select count(*) from public.pod_results result where result.pod_id = pod.id and result.outcome is not null)
    ),
    all_totals as (
      select p.tournament_id, p.id as player_id,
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
      join linked_tournaments linked on linked.tournament_id = p.tournament_id
      join public.tournaments tournament on tournament.id = p.tournament_id
      left join public.pod_results pr on pr.player_id = p.id
      left join complete_pods cp on cp.pod_id = pr.pod_id
      left join public.pods pod on pod.id = pr.pod_id
      left join public.rounds round on round.id = pod.round_id
      group by p.tournament_id, p.id, tournament.tracks_kills, tournament.tie_breakers, tournament.free_tables
    ),
    opponent_strength as (
      select own.tournament_id, own.player_id, coalesce(avg(opponent.points), 0) as value
      from all_totals own
      left join public.pod_results own_result on own_result.player_id = own.player_id
      left join public.pod_results opponent_result on opponent_result.pod_id = own_result.pod_id and opponent_result.player_id <> own.player_id
      left join all_totals opponent on opponent.tournament_id = own.tournament_id and opponent.player_id = opponent_result.player_id
      group by own.tournament_id, own.player_id
    ),
    finished_ranks as (
      select totals.tournament_id, totals.player_id,
        rank() over (partition by totals.tournament_id order by totals.points desc,
          -- En mesas libres solo cuentan los puntos: con los mismos, comparten el puesto.
          case when totals.free_tables then '{}'::numeric[] else array[totals.wins, totals.draws, -totals.losses,
            case when totals.wins + totals.losses + totals.draws > 0 then (totals.wins + totals.draws * 0.5) / (totals.wins + totals.losses + totals.draws) else 0 end]
            || event_internal.tie_key(totals.tie_breakers, totals.kills, strength.value,
              totals.win_time, totals.first_bloods) end desc) as position
      from all_totals totals
      join public.tournaments tournament on tournament.id = totals.tournament_id
      join opponent_strength strength on strength.tournament_id = totals.tournament_id and strength.player_id = totals.player_id
      where tournament.status = 'finalizado' or (select count(*) from public.rounds round where round.tournament_id = tournament.id and round.status = 'completada') >= tournament.planned_rounds
    )
    select count(entry.player_id)::integer, coalesce(sum(totals.rounds_played), 0)::integer,
      coalesce(sum(totals.wins), 0)::integer, coalesce(sum(totals.losses), 0)::integer,
      coalesce(sum(totals.draws), 0)::integer, coalesce(sum(totals.points), 0)::integer,
      coalesce(sum(totals.kills), 0)::integer, (count(rank.position) filter (where rank.position <= 3))::integer
    from linked_entries entry
    left join all_totals totals on totals.tournament_id = entry.tournament_id and totals.player_id = entry.player_id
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
    linked_tournaments as (select distinct tournament_id from linked_entries),
    complete_pods as (
      select pod.id as pod_id
      from public.pods pod
      join public.rounds round on round.id = pod.round_id
      join linked_tournaments linked on linked.tournament_id = round.tournament_id
      where (select count(*) from public.pod_players seat where seat.pod_id = pod.id)
        = (select count(*) from public.pod_results result where result.pod_id = pod.id and result.outcome is not null)
    ),
    all_totals as (
      select p.tournament_id, p.id as player_id,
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
      join linked_tournaments linked on linked.tournament_id = p.tournament_id
      join public.tournaments tournament on tournament.id = p.tournament_id
      left join public.pod_results pr on pr.player_id = p.id
      left join complete_pods cp on cp.pod_id = pr.pod_id
      left join public.pods pod on pod.id = pr.pod_id
      left join public.rounds round on round.id = pod.round_id
      group by p.tournament_id, p.id, tournament.tracks_kills, tournament.tie_breakers, tournament.free_tables
    ),
    opponent_strength as (
      select own.tournament_id, own.player_id, coalesce(avg(opponent.points), 0) as value
      from all_totals own
      left join public.pod_results own_result on own_result.player_id = own.player_id
      left join public.pod_results opponent_result on opponent_result.pod_id = own_result.pod_id and opponent_result.player_id <> own.player_id
      left join all_totals opponent on opponent.tournament_id = own.tournament_id and opponent.player_id = opponent_result.player_id
      group by own.tournament_id, own.player_id
    ),
    ranks as (
      select totals.tournament_id, totals.player_id,
        (rank() over (partition by totals.tournament_id order by totals.points desc,
          -- En mesas libres solo cuentan los puntos: con los mismos, comparten el puesto.
          case when totals.free_tables then '{}'::numeric[] else array[totals.wins, totals.draws, -totals.losses,
            case when totals.wins + totals.losses + totals.draws > 0 then (totals.wins + totals.draws * 0.5) / (totals.wins + totals.losses + totals.draws) else 0 end]
            || event_internal.tie_key(totals.tie_breakers, totals.kills, strength.value,
              totals.win_time, totals.first_bloods) end desc))::integer as position,
        (count(*) over (partition by totals.tournament_id))::integer as player_count
      from all_totals totals
      join opponent_strength strength on strength.tournament_id = totals.tournament_id and strength.player_id = totals.player_id
    )
    select tournament.id, tournament.name, tournament.format, tournament.public_slug, tournament.created_at,
      rank.player_count, rank.position,
      (tournament.status = 'finalizado' or (select count(*) from public.rounds round where round.tournament_id = tournament.id and round.status = 'completada') >= tournament.planned_rounds),
      totals.rounds_played, totals.wins, totals.losses, totals.draws, totals.points, totals.kills
    from linked_entries entry
    join public.tournaments tournament on tournament.id = entry.tournament_id
    join all_totals totals on totals.tournament_id = entry.tournament_id and totals.player_id = entry.player_id
    join ranks rank on rank.tournament_id = entry.tournament_id and rank.player_id = entry.player_id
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
  linked_tournaments as (select distinct tournament_id from linked_entries),
  complete_pods as (
    select pod.id as pod_id
    from public.pods pod
    join public.rounds round on round.id = pod.round_id
    join linked_tournaments linked on linked.tournament_id = round.tournament_id
    where (select count(*) from public.pod_players seat where seat.pod_id = pod.id)
      = (select count(*) from public.pod_results result where result.pod_id = pod.id and result.outcome is not null)
  ),
  all_totals as (
    select p.tournament_id, p.id as player_id,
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
    join linked_tournaments linked on linked.tournament_id = p.tournament_id
    join public.tournaments tournament on tournament.id = p.tournament_id
    left join public.pod_results pr on pr.player_id = p.id
    left join complete_pods cp on cp.pod_id = pr.pod_id
    left join public.pods pod on pod.id = pr.pod_id
    left join public.rounds round on round.id = pod.round_id
    group by p.tournament_id, p.id, tournament.tracks_kills, tournament.tie_breakers, tournament.free_tables
  ),
  opponent_strength as (
    select own.tournament_id, own.player_id, coalesce(avg(opponent.points), 0) as value
    from all_totals own
    left join public.pod_results own_result on own_result.player_id = own.player_id
    left join public.pod_results opponent_result on opponent_result.pod_id = own_result.pod_id and opponent_result.player_id <> own.player_id
    left join all_totals opponent on opponent.tournament_id = own.tournament_id and opponent.player_id = opponent_result.player_id
    group by own.tournament_id, own.player_id
  ),
  ranks as (
    select totals.tournament_id, totals.player_id,
      (rank() over (partition by totals.tournament_id order by totals.points desc,
        -- En mesas libres solo cuentan los puntos: con los mismos, comparten el puesto.
        case when totals.free_tables then '{}'::numeric[] else array[totals.wins, totals.draws, -totals.losses,
          case when totals.wins + totals.losses + totals.draws > 0 then (totals.wins + totals.draws * 0.5) / (totals.wins + totals.losses + totals.draws) else 0 end]
          || event_internal.tie_key(totals.tie_breakers, totals.kills, strength.value,
            totals.win_time, totals.first_bloods) end desc))::integer as position,
      (count(*) over (partition by totals.tournament_id))::integer as player_count
    from all_totals totals
    join opponent_strength strength on strength.tournament_id = totals.tournament_id and strength.player_id = totals.player_id
  ),
  history as (
    select tournament.id, tournament.name, tournament.format, tournament.public_slug, tournament.created_at,
      standing.player_count, standing.position,
      (tournament.status = 'finalizado' or (select count(*) from public.rounds round where round.tournament_id = tournament.id and round.status = 'completada') >= tournament.planned_rounds) as is_final,
      totals.rounds_played, totals.wins, totals.losses, totals.draws, totals.points, totals.kills,
      entry.deck_name, entry.deck_url, entry.deck_commander, entry.deck_commander_image, entry.deck_colors
    from linked_entries entry
    join public.tournaments tournament on tournament.id = entry.tournament_id
    join all_totals totals on totals.tournament_id = entry.tournament_id and totals.player_id = entry.player_id
    join ranks standing on standing.tournament_id = entry.tournament_id and standing.player_id = entry.player_id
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

COMMIT;
