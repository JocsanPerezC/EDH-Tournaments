-- Amigos: solicitudes entre jugadores y perfiles que solo ven los amigos
-- (ver docs/decisions/0019-amigos.md).
--
-- 1) `friendships` guarda una fila por pareja. Nadie la lee directo: todo pasa por funciones.
--    Quien envió una solicitud rechazada la sigue viendo como enviada: no se le avisa.
-- 2) `profile_visibility` admite 'friends', que pasa a ser lo normal. La primera vez que se aplica,
--    los perfiles privados pasan a «Mis amigos»: nadie tiene amigos todavía, así que nadie los ve
--    hasta que su dueño acepte a alguien. Los públicos siguen públicos.
-- 3) get_public_profile respeta esa opción según quién mira, y agrega los mazos.
-- 4) event_internal.tournament_snapshot dice qué participantes tienen cuenta (`hasAccount`), solo a
--    quien inició sesión, para poder abrir su ficha desde el torneo.
--
-- Requiere 20261129130000_perfil_publico.sql, 20261102160000_mazos.sql y
-- 20270109120000_enlace_de_companion.sql. Redefine completas public.get_public_profile y
-- event_internal.tournament_snapshot.

BEGIN;

CREATE TABLE IF NOT EXISTS public.friendships (
  requester_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending',
  -- Rechazada y luego cancelada por quien la envió: deja de salir entre sus enviadas.
  withdrawn boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  responded_at timestamp with time zone,
  PRIMARY KEY (requester_id, receiver_id),
  CONSTRAINT friendships_status_check CHECK (status IN ('pending', 'accepted', 'rejected')),
  CONSTRAINT friendships_not_self CHECK (requester_id <> receiver_id)
);
-- Una sola fila por pareja, sin importar quién envió la solicitud.
CREATE UNIQUE INDEX IF NOT EXISTS friendships_pair_key ON public.friendships
  (least(requester_id, receiver_id), greatest(requester_id, receiver_id));
CREATE INDEX IF NOT EXISTS friendships_receiver_idx ON public.friendships (receiver_id, status);

ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.friendships FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.friendships TO service_role;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass AND conname = 'profiles_profile_visibility_check'
      AND pg_get_constraintdef(oid) LIKE '%friends%'
  ) THEN
    ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_profile_visibility_check;
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_profile_visibility_check
      CHECK (profile_visibility IN ('private', 'friends', 'public'));
    ALTER TABLE public.profiles ALTER COLUMN profile_visibility SET DEFAULT 'friends';
    UPDATE public.profiles SET profile_visibility = 'friends' WHERE profile_visibility = 'private';
  END IF;
END;
$$;

-- Ayudas internas: no se pueden llamar desde la app.
CREATE OR REPLACE FUNCTION public.is_active_player(p_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select exists (
    select from public.profiles p
    where p.id = p_id and p.role_locked and p.role = 'player' and p.suspended_at is null
  );
$$;
REVOKE ALL ON FUNCTION public.is_active_player(uuid) FROM PUBLIC, anon, authenticated;

-- Qué es una cuenta para quien mira: 'self', 'friends', 'sent', 'received' o 'none'.
CREATE OR REPLACE FUNCTION public.friend_relation(p_viewer uuid, p_other uuid) RETURNS text
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select case when p_viewer = p_other then 'self' else coalesce((
    select case
      when f.status = 'accepted' then 'friends'
      when f.requester_id = p_viewer and not f.withdrawn then 'sent'
      when f.receiver_id = p_viewer and f.status = 'pending' then 'received'
    end
    from public.friendships f
    where (f.requester_id = p_viewer and f.receiver_id = p_other)
      or (f.requester_id = p_other and f.receiver_id = p_viewer)
  ), 'none') end;
$$;
REVOKE ALL ON FUNCTION public.friend_relation(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- Cuenta de quien llama; falla si no es de jugador.
CREATE OR REPLACE FUNCTION public.require_player() RETURNS uuid
    LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  if auth.uid() is null or not public.is_active_player(auth.uid()) then
    raise exception 'Player account required';
  end if;
  return auth.uid();
end;
$$;
REVOKE ALL ON FUNCTION public.require_player() FROM PUBLIC, anon, authenticated;

-- Perfil que puede ver quien llama: el propio, uno público o el de un amigo que lo comparte.
-- Los cálculos son los de 20261129130000; solo cambian quién lo ve y los mazos.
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
      coalesce(sum(case when tournament.tracks_kills then pr.kills else 0 end), 0)::integer as kills
    from public.players p
    join linked_tournaments linked on linked.tournament_id = p.tournament_id
    join public.tournaments tournament on tournament.id = p.tournament_id
    left join public.pod_results pr on pr.player_id = p.id
    left join complete_pods cp on cp.pod_id = pr.pod_id
    group by p.tournament_id, p.id, tournament.tracks_kills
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
      (rank() over (partition by totals.tournament_id order by totals.points desc, totals.wins desc, totals.draws desc, totals.losses asc,
        case when totals.wins + totals.losses + totals.draws > 0 then (totals.wins + totals.draws * 0.5) / (totals.wins + totals.losses + totals.draws) else 0 end desc,
        totals.kills desc, strength.value desc))::integer as position,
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
    select tournament.name as tournament_name, round.number as round_number, result.outcome::text as outcome,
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
        'tournamentName', r.tournament_name, 'roundNumber', r.round_number,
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

-- Ficha de un jugador, para cualquier cuenta con sesión: apodo, foto y alta siempre; lo demás en
-- `profile`, nulo si no lo puede ver.
CREATE OR REPLACE FUNCTION public.get_player_card(p_nickname text) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select jsonb_build_object(
    'nickname', p.nickname,
    'avatarUrl', p.avatar_url,
    'memberSince', p.created_at,
    'relation', public.friend_relation(auth.uid(), p.id),
    'profile', public.get_public_profile(p.nickname)
  )
  from public.profiles p
  where lower(p.nickname) = lower(trim(p_nickname))
    and public.is_active_player(p.id)
    and exists (select from public.profiles v where v.id = auth.uid() and v.suspended_at is null);
$$;
REVOKE ALL ON FUNCTION public.get_player_card(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_player_card(text) TO authenticated;

-- Devuelve qué pasó: 'sent', 'accepted' (la otra persona ya la había enviado), 'friends',
-- 'pending', 'self', 'not_found' o 'limit'.
CREATE OR REPLACE FUNCTION public.send_friend_request(p_nickname text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  me uuid := public.require_player();
  other uuid;
  existing public.friendships;
begin
  select p.id into other from public.profiles p
  where lower(p.nickname) = lower(trim(p_nickname)) and public.is_active_player(p.id);
  if other is null then return 'not_found'; end if;
  if other = me then return 'self'; end if;

  -- Si los dos la envían a la vez, la segunda espera y acepta la primera.
  perform pg_advisory_xact_lock(
    hashtextextended(least(me, other)::text || greatest(me, other)::text, 0)
  );
  select * into existing from public.friendships f
  where (f.requester_id = me and f.receiver_id = other)
    or (f.requester_id = other and f.receiver_id = me);

  if existing.status = 'accepted' then return 'friends'; end if;
  if existing.requester_id = me and not existing.withdrawn then return 'pending'; end if;
  -- La otra persona ya la había enviado, aunque se le hubiera rechazado.
  if existing.requester_id = other and not existing.withdrawn then
    update public.friendships set status = 'accepted', responded_at = now()
    where requester_id = other and receiver_id = me;
    return 'accepted';
  end if;

  if (select count(*) from public.friendships f
      where f.requester_id = me and f.status <> 'accepted' and not f.withdrawn) >= 50 then
    return 'limit';
  end if;
  if existing.requester_id = me then
    -- Ya se la rechazaron: vuelve a verla como enviada, pero no le llega de nuevo.
    update public.friendships set withdrawn = false
    where requester_id = me and receiver_id = other;
  else
    delete from public.friendships where requester_id = other and receiver_id = me;
    insert into public.friendships(requester_id, receiver_id) values (me, other);
  end if;
  return 'sent';
end;
$$;
REVOKE ALL ON FUNCTION public.send_friend_request(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.send_friend_request(text) TO authenticated;

-- Las tres siguientes devuelven si había algo que cambiar.
CREATE OR REPLACE FUNCTION public.answer_friend_request(p_nickname text, p_accept boolean) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  me uuid := public.require_player();
begin
  update public.friendships f
  set status = case when p_accept then 'accepted' else 'rejected' end, responded_at = now()
  from public.profiles p
  where lower(p.nickname) = lower(trim(p_nickname))
    and f.requester_id = p.id and f.receiver_id = me and f.status = 'pending';
  return found;
end;
$$;
REVOKE ALL ON FUNCTION public.answer_friend_request(text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.answer_friend_request(text, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.cancel_friend_request(p_nickname text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  me uuid := public.require_player();
  other uuid := (select p.id from public.profiles p where lower(p.nickname) = lower(trim(p_nickname)));
begin
  delete from public.friendships f
  where f.requester_id = me and f.receiver_id = other and f.status = 'pending';
  if found then return true; end if;
  -- Rechazada: se conserva para que no pueda insistir.
  update public.friendships f set withdrawn = true
  where f.requester_id = me and f.receiver_id = other and f.status = 'rejected' and not f.withdrawn;
  return found;
end;
$$;
REVOKE ALL ON FUNCTION public.cancel_friend_request(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_friend_request(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.remove_friend(p_nickname text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  me uuid := public.require_player();
begin
  delete from public.friendships f using public.profiles p
  where lower(p.nickname) = lower(trim(p_nickname)) and f.status = 'accepted'
    and ((f.requester_id = me and f.receiver_id = p.id)
      or (f.requester_id = p.id and f.receiver_id = me));
  return found;
end;
$$;
REVOKE ALL ON FUNCTION public.remove_friend(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.remove_friend(text) TO authenticated;

-- Todo lo de la página de amigos. `tournament` es el último torneo que jugaron juntos.
CREATE OR REPLACE FUNCTION public.get_my_friends() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  me uuid := public.require_player();
begin
  return (
    with related as (
      select f.*, case when f.requester_id = me then f.receiver_id else f.requester_id end as other_id
      from public.friendships f
      where f.requester_id = me or f.receiver_id = me
    ),
    people as (
      select r.other_id, r.requester_id, r.status, r.withdrawn, r.created_at,
        p.nickname, p.avatar_url, p.profile_visibility
      from related r join public.profiles p on p.id = r.other_id
      where public.is_active_player(p.id)
    ),
    shared as (
      select distinct on (theirs.profile_id) theirs.profile_id, t.name, t.created_at
      from public.players mine
      join public.players theirs on theirs.tournament_id = mine.tournament_id
        and theirs.profile_id is not null and theirs.profile_id <> me
      join public.tournaments t on t.id = mine.tournament_id
      where mine.profile_id = me
      order by theirs.profile_id, t.created_at desc
    )
    select jsonb_build_object(
      'friends', coalesce((
        select jsonb_agg(jsonb_build_object(
          'nickname', o.nickname, 'avatarUrl', o.avatar_url,
          'visible', o.profile_visibility <> 'private', 'commander', favorite.info
        ) order by lower(o.nickname))
        from people o
        -- El comandante más jugado en torneos públicos, igual que en su perfil.
        left join lateral (
          select jsonb_build_object(
            'name', (array_agg(entry.deck_commander order by t.created_at desc))[1],
            'colors', (array_agg(entry.deck_colors order by t.created_at desc))[1]
          ) as info
          from public.players entry
          join public.tournaments t on t.id = entry.tournament_id and t.is_public
          left join lateral (
            select count(*) as total from public.pod_results result
            where result.player_id = entry.id and result.outcome = 'win'
          ) wins on true
          where entry.profile_id = o.other_id and o.profile_visibility <> 'private'
            and nullif(trim(entry.deck_commander), '') is not null
          group by lower(trim(entry.deck_commander))
          order by count(*) desc, sum(wins.total) desc, lower(trim(entry.deck_commander))
          limit 1
        ) favorite on true
        where o.status = 'accepted'
      ), '[]'::jsonb),
      'received', coalesce((
        select jsonb_agg(jsonb_build_object(
          'nickname', o.nickname, 'avatarUrl', o.avatar_url, 'tournament', s.name
        ) order by o.created_at desc)
        from people o left join shared s on s.profile_id = o.other_id
        where o.status = 'pending' and o.requester_id <> me
      ), '[]'::jsonb),
      'sent', coalesce((
        select jsonb_agg(jsonb_build_object(
          'nickname', o.nickname, 'avatarUrl', o.avatar_url
        ) order by o.created_at desc)
        from people o
        where o.status <> 'accepted' and o.requester_id = me and not o.withdrawn
      ), '[]'::jsonb),
      'suggestions', coalesce((
        select jsonb_agg(jsonb_build_object(
          'nickname', k.nickname, 'avatarUrl', k.avatar_url, 'tournament', k.name
        ) order by k.created_at desc, lower(k.nickname))
        from (
          select p.nickname, p.avatar_url, s.name, s.created_at
          from shared s join public.profiles p on p.id = s.profile_id
          where public.is_active_player(p.id)
            and not exists (select from related r where r.other_id = p.id)
          order by s.created_at desc, lower(p.nickname)
          limit 12
        ) k
      ), '[]'::jsonb)
    )
  );
end;
$$;
REVOKE ALL ON FUNCTION public.get_my_friends() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_friends() TO authenticated;

-- Para el aviso del menú de la cuenta.
CREATE OR REPLACE FUNCTION public.count_friend_requests() RETURNS integer
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select count(*)::integer from public.friendships f
  where f.receiver_id = auth.uid() and f.status = 'pending'
    and public.is_active_player(f.requester_id);
$$;
REVOKE ALL ON FUNCTION public.count_friend_requests() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.count_friend_requests() TO authenticated;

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
    'venuePlace', (select jsonb_build_object('name', v.name, 'canton', v.info -> 'canton',
        'province', v.info -> 'province', 'country', v.info -> 'country')
      from event_internal.published_venues v
      where v.id = coalesce(t.venue_id, (select e.venue_id from public.events e where e.id = t.event_id))),
    'imagePath', t.image_path,
    'eventImagePath', (select e.image_path from public.events e where e.id = t.event_id),
    'companionUrl', t.companion_url,
    'eventCompanionUrl', (select e.companion_url from public.events e where e.id = t.event_id),
    'tracksKills', t.tracks_kills, 'tracksFirstBlood', t.tracks_first_blood,
    'tracksWinMethod', t.tracks_win_method, 'winMethods', to_jsonb(t.win_methods),
    'maxBracket', t.max_bracket, 'ruleTags', to_jsonb(t.rule_tags),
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
REVOKE ALL ON FUNCTION event_internal.tournament_snapshot(public.tournaments, boolean)
  FROM PUBLIC, anon, authenticated;

COMMIT;
