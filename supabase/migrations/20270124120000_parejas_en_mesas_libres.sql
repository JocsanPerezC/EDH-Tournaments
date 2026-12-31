-- Parejas fijas también en mesas libres (docs/decisions/0025-parejas-fijas.md).
--
-- 1) Un torneo de Dual Commander puede ser de mesas libres y de parejas fijas a la vez. Los eventos
--    siguen fuera.
-- 2) Ahí nadie descansa: cada mesa son dos parejas completas y la base no acepta otra cosa.
-- 3) save_player_pairs, redefinida completa, toma antes el torneo.
--
-- Los puestos (event_internal.tournament_totals) y la mesa que lee Life Counter
-- (get_my_tournament_table) ya cuentan por pareja y no cambian.
--
-- Requiere 20270121120000_mesas_libres.sql y 20270122120000_parejas_fijas.sql. Mientras falte, crear
-- un torneo con las dos cosas da un aviso; todo lo demás funciona antes y después.

BEGIN;

ALTER TABLE public.tournaments DROP CONSTRAINT IF EXISTS tournaments_fixed_pairs_check;
ALTER TABLE public.tournaments ADD CONSTRAINT tournaments_fixed_pairs_check
  CHECK (NOT fixed_pairs OR (format = 'Dual Commander' AND event_id IS NULL));

-- Se mira la mesa entera, ya con todos sentados: la web los sienta en una sola orden. Las personas
-- quedan tomadas, así que si en otra pantalla separan a una pareja, una de las dos espera.
CREATE OR REPLACE FUNCTION event_internal.guard_free_pairs() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  perform from public.players player
  join seated on seated.player_id = player.id
  join public.tournaments t on t.id = player.tournament_id and t.free_tables and t.fixed_pairs
  order by player.id
  for share of player;
  if not found then
    return null;
  end if;
  if exists (
    select from (select distinct pod_id from seated) touched
    join public.pods pod on pod.id = touched.pod_id
    join public.rounds r on r.id = pod.round_id
    join public.tournaments t on t.id = r.tournament_id and t.free_tables and t.fixed_pairs
    join public.pod_players seat on seat.pod_id = pod.id
    join public.players player on player.id = seat.player_id
    group by pod.id
    having count(*) <> 4 or count(player.pair_id) <> 4 or count(distinct player.pair_id) <> 2
  ) then
    raise exception 'A table is two pairs';
  end if;
  return null;
end;
$$;
REVOKE ALL ON FUNCTION event_internal.guard_free_pairs() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_free_pairs ON public.pod_players;
CREATE TRIGGER guard_free_pairs AFTER INSERT ON public.pod_players
  REFERENCING NEW TABLE AS seated
  FOR EACH STATEMENT EXECUTE FUNCTION event_internal.guard_free_pairs();

-- Como en 20270122120000, pero toma primero el torneo: el mismo orden que al armar una mesa, para que
-- las dos cosas a la vez no se bloqueen entre sí.
CREATE OR REPLACE FUNCTION public.save_player_pairs(p_tournament_id uuid, p_pairs jsonb) RETURNS void
    LANGUAGE sql SECURITY INVOKER SET search_path TO 'public' AS $$
  select from public.tournaments where id = p_tournament_id for update;
  update public.players player
  set pair_id = item.pair
  from jsonb_to_recordset(p_pairs) as item(player uuid, pair uuid)
  where player.id = item.player and player.tournament_id = p_tournament_id;
$$;
REVOKE ALL ON FUNCTION public.save_player_pairs(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_player_pairs(uuid, jsonb) TO authenticated;

COMMIT;
