-- Resultado de la mesa enviado desde Life Counter EDH Tournaments
-- (ver docs/decisions/0020-resultados-enviados-por-la-mesa.md).
--
-- 1) `pod_reports` guarda lo último que envió cada mesa, con un resumen de la partida. Nadie la lee
--    directo: todo pasa por funciones.
-- 2) Un envío nunca toca `pod_results`: la clasificación cambia solo cuando guarda quien organiza.
-- 3) El resumen cuenta para las estadísticas de cada jugador cuando la mesa ya está guardada.
--
-- Requiere 20261128120000_forma_de_victoria.sql y 20270115120000_amigos.sql (require_player).
-- No redefine nada: se puede aplicar antes de publicar la web y la app.

BEGIN;

CREATE TABLE IF NOT EXISTS public.pod_reports (
  pod_id uuid PRIMARY KEY REFERENCES public.pods(id) ON DELETE CASCADE,
  -- Quien lo envió, sentado en esa mesa.
  reporter_id uuid REFERENCES public.players(id) ON DELETE SET NULL,
  -- [{ playerId, points, kills, firstBlood, outcome, winMethod }], uno por asiento.
  results jsonb NOT NULL,
  -- Resumen de la partida; vacío si el contador no lo mandó.
  summary jsonb,
  finished_at timestamp with time zone NOT NULL,
  -- También es la versión: cambia si la mesa corrige el resultado.
  reported_at timestamp with time zone NOT NULL DEFAULT clock_timestamp(),
  corrected boolean NOT NULL DEFAULT false,
  -- 'pending': sin revisar; 'used': quien organiza guardó la mesa con él; 'discarded': lo descartó.
  status text NOT NULL DEFAULT 'pending',
  CONSTRAINT pod_reports_status_check CHECK (status IN ('pending', 'used', 'discarded')),
  CONSTRAINT pod_reports_results_check CHECK (jsonb_typeof(results) = 'array'),
  CONSTRAINT pod_reports_summary_check
    CHECK (summary IS NULL OR (jsonb_typeof(summary) = 'object' AND octet_length(summary::text) <= 10000))
);
CREATE INDEX IF NOT EXISTS pod_reports_reporter_idx ON public.pod_reports (reporter_id);

ALTER TABLE public.pod_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.pod_reports FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.pod_reports TO service_role;

-- Un torneo activo en el que está inscrita la cuenta: sus reglas, los participantes y la mesa que le
-- toca en la ronda en juego. También en torneos privados; sin inscripción no devuelve nada.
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
    'id', t.id, 'name', t.name, 'format', t.format,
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

-- Envía el resultado de la mesa, o corrige el que ya se envió. Devuelve 'sent', 'updated' o por qué
-- no se pudo: 'not_yours', 'closed', 'table_changed' o 'invalid'.
CREATE OR REPLACE FUNCTION public.send_table_report(
  p_pod_id uuid,
  p_results jsonb,
  p_finished_at timestamp with time zone DEFAULT NULL,
  p_summary jsonb DEFAULT NULL
) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  account uuid := public.require_player();
  reporter uuid;
  rules record;
  seats integer;
  clean jsonb;
  existed boolean;
begin
  select p.id into reporter
  from public.pod_players seat
  join public.players p on p.id = seat.player_id
  where seat.pod_id = p_pod_id and p.profile_id = account;
  if reporter is null then
    return 'not_yours';
  end if;

  select t.status = 'activo' and r.status = 'activa' as open, r.started_at,
    t.tracks_kills, t.tracks_first_blood, t.tracks_win_method, t.win_methods
  into rules
  from public.pods pod
  join public.rounds r on r.id = pod.round_id
  join public.tournaments t on t.id = r.tournament_id
  where pod.id = p_pod_id;
  if not rules.open then
    return 'closed';
  end if;

  if p_results is null or jsonb_typeof(p_results) <> 'array' then
    return 'invalid';
  end if;
  select count(*) into seats from public.pod_players seat where seat.pod_id = p_pod_id;
  -- Uno por asiento, sin faltar ni repetir a nadie.
  if jsonb_array_length(p_results) <> seats or seats <> (
    select count(*) from public.pod_players seat
    where seat.pod_id = p_pod_id and exists (
      select from jsonb_array_elements(p_results) item
      where item->>'playerId' = seat.player_id::text
    )
  ) then
    return 'table_changed';
  end if;
  if exists (
    select from jsonb_array_elements(p_results) item
    where coalesce(item->>'points', '') !~ '^[0-9]{1,3}$'
      or coalesce(item->>'kills', '0') !~ '^[0-9]{1,2}$'
      or coalesce(item->>'outcome', '') not in ('win', 'loss', 'draw')
  ) then
    return 'invalid';
  end if;
  -- Empate de toda la mesa, o alguien gana y alguien pierde.
  if not (
    select count(*) filter (where item->>'outcome' = 'draw') = seats
      or (count(*) filter (where item->>'outcome' = 'win') > 0
        and count(*) filter (where item->>'outcome' = 'loss') > 0
        and count(*) filter (where item->>'outcome' = 'draw') = 0)
    from jsonb_array_elements(p_results) item
  ) or (
    rules.tracks_kills and exists (
      select from jsonb_array_elements(p_results) item
      where coalesce(item->>'kills', '0')::integer > seats - 1
    )
  ) or (
    select count(*) from jsonb_array_elements(p_results) item where item->'firstBlood' = 'true'::jsonb
  ) > 1 then
    return 'invalid';
  end if;

  -- Solo queda lo que el torneo registra.
  select jsonb_agg(jsonb_build_object(
    'playerId', item->>'playerId',
    'points', (item->>'points')::integer,
    'kills', case when rules.tracks_kills then coalesce(item->>'kills', '0')::integer else 0 end,
    'firstBlood', rules.tracks_first_blood and coalesce(item->'firstBlood' = 'true'::jsonb, false),
    'outcome', item->>'outcome',
    'winMethod', case
      when rules.tracks_win_method and item->>'outcome' = 'win'
        and item->>'winMethod' = any (rules.win_methods)
      then item->>'winMethod'
    end
  ) order by item->>'playerId')
  into clean
  from jsonb_array_elements(p_results) item;

  existed := exists (
    select from public.pod_reports report
    where report.pod_id = p_pod_id and report.status <> 'discarded'
  );
  insert into public.pod_reports as report (pod_id, reporter_id, results, summary, finished_at)
  values (
    p_pod_id, reporter, clean,
    -- Un resumen que no se entiende no detiene el resultado.
    case
      when jsonb_typeof(p_summary) = 'object' and octet_length(p_summary::text) <= 10000
      then p_summary
    end,
    least(now(), greatest(coalesce(p_finished_at, now()), rules.started_at))
  )
  on conflict (pod_id) do update set
    reporter_id = excluded.reporter_id,
    results = excluded.results,
    summary = coalesce(excluded.summary, report.summary),
    finished_at = case
      when report.status <> 'discarded' and report.results = excluded.results
      then report.finished_at else excluded.finished_at end,
    -- Enviar dos veces lo mismo (por ejemplo, sin buena conexión) no es una corrección.
    reported_at = case
      when report.status <> 'discarded' and report.results = excluded.results
      then report.reported_at else clock_timestamp() end,
    corrected = report.status <> 'discarded'
      and (report.corrected or report.results <> excluded.results),
    status = case
      when report.status = 'used' and report.results = excluded.results
      then 'used' else 'pending' end;
  return case when existed then 'updated' else 'sent' end;
end;
$$;

-- Lo que enviaron las mesas de la ronda en juego. Deja de salir si cambió quién está en la mesa.
CREATE OR REPLACE FUNCTION public.get_table_reports(p_tournament_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  if not public.is_tournament_owner(p_tournament_id) then
    raise exception 'Not authorized to read these reports';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'podId', report.pod_id, 'reporter', reporter.name, 'results', report.results,
      'finishedAt', report.finished_at, 'reportedAt', report.reported_at,
      'corrected', report.corrected, 'status', report.status
    ) order by pod.number)
    from public.pod_reports report
    join public.pods pod on pod.id = report.pod_id
    join public.rounds r on r.id = pod.round_id
    left join public.players reporter on reporter.id = report.reporter_id
    where r.tournament_id = p_tournament_id and r.status = 'activa'
      and report.status <> 'discarded'
      and jsonb_array_length(report.results)
        = (select count(*) from public.pod_players seat where seat.pod_id = pod.id)
      and not exists (
        select from public.pod_players seat
        where seat.pod_id = pod.id and not exists (
          select from jsonb_array_elements(report.results) item
          where item->>'playerId' = seat.player_id::text
        )
      )
  ), '[]'::jsonb);
end;
$$;

-- Quien organiza ya lo usó o lo descarta. `p_reported_at` es el envío que vio: si la mesa mandó otro
-- mientras tanto, no cambia nada y devuelve falso.
CREATE OR REPLACE FUNCTION public.review_table_report(
  p_pod_id uuid, p_status text, p_reported_at timestamp with time zone
) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  if not exists (
    select from public.pods pod
    join public.rounds r on r.id = pod.round_id
    where pod.id = p_pod_id and public.is_tournament_owner(r.tournament_id)
  ) then
    raise exception 'Not authorized to review this report';
  end if;
  if p_status is null or p_status not in ('used', 'discarded') then
    raise exception 'Invalid status';
  end if;
  update public.pod_reports report set status = p_status
  where report.pod_id = p_pod_id and report.reported_at = p_reported_at;
  return found;
end;
$$;

-- «En la mesa», en las estadísticas del jugador: lo que contó Life Counter en partidas de torneo.
CREATE OR REPLACE FUNCTION public.get_my_table_statistics() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  account uuid := public.require_player();
begin
  return (
    with mine as (
      select result.outcome, report.summary->>'first' = p.id::text as went_first,
        case when seat->>'mulligans' ~ '^[0-9]{1,2}$' then (seat->>'mulligans')::integer end as mulligans,
        case when seat->>'time' ~ '^[0-9]{1,6}$' then (seat->>'time')::integer end as seconds,
        seat->>'out' as out_reason
      from public.players p
      join public.pod_results result on result.player_id = p.id
      join public.pod_reports report on report.pod_id = result.pod_id
      cross join lateral jsonb_array_elements(
        case when jsonb_typeof(report.summary->'players') = 'array'
          then report.summary->'players' else '[]'::jsonb end
      ) seat
      where p.profile_id = account and seat->>'id' = p.id::text and report.status <> 'discarded'
        -- Solo mesas con el resultado de todos, igual que la clasificación.
        and (select count(*) from public.pod_players other where other.pod_id = result.pod_id)
          = (select count(*) from public.pod_results other
             where other.pod_id = result.pod_id and other.outcome is not null)
    )
    select jsonb_build_object(
      'games', count(*),
      'averageMulligans', round(avg(mulligans), 1),
      'firstGames', count(*) filter (where went_first),
      'firstWins', count(*) filter (where went_first and outcome = 'win'),
      'averageSeconds', round(avg(seconds)),
      'outs', jsonb_build_object(
        'life', count(*) filter (where out_reason = 'life'),
        'commander', count(*) filter (where out_reason = 'commander'),
        'poison', count(*) filter (where out_reason = 'poison')
      )
    )
    from mine
  );
end;
$$;

REVOKE ALL ON FUNCTION public.get_my_tournament_table(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.send_table_report(uuid, jsonb, timestamp with time zone, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_table_reports(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.review_table_report(uuid, text, timestamp with time zone) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_my_table_statistics() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_tournament_table(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.send_table_report(uuid, jsonb, timestamp with time zone, jsonb) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_table_reports(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.review_table_report(uuid, text, timestamp with time zone) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_my_table_statistics() TO authenticated, service_role;

COMMIT;
