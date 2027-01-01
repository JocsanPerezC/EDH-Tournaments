-- Límites por cuenta y por torneo:
--
-- 1) 50 torneos sueltos por organizador (antes 10), contando los terminados. Las fechas de un evento
--    siguen sin contar. Los 10 eventos activos de save_event no cambian.
-- 2) 12 rondas por torneo y por fecha de evento. Mesas libres sigue sin máximo.
-- 3) 120 caracteres en el nombre del torneo y 50 en el formato.
-- 4) El cupo de jugadores también se revisa al agregarlos a mano.
-- 5) 10 sedes por organizador y 20 mazos por jugador.
--
-- Son disparadores y no CHECK para que nadie pierda nada: lo que ya pase de un límite se conserva y
-- se puede seguir editando; solo se rechaza lo nuevo.
--
-- Requiere 20261223120000_eventos.sql, 20270121120000_mesas_libres.sql y
-- 20270123120000_compartir_sedes.sql. Aplícala antes de publicar la web: sin ella, la base sigue
-- rechazando el torneo número 11.

BEGIN;

CREATE OR REPLACE FUNCTION public.enforce_tournament_limit() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if new.event_id is not null then return new; end if;
  perform 1 from public.profiles where id = new.owner_id for update;
  if (select count(*) from public.tournaments where owner_id = new.owner_id and event_id is null) >= 50 then
    raise exception 'Solo puedes tener un máximo de 50 torneos.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
REVOKE ALL ON FUNCTION public.enforce_tournament_limit() FROM PUBLIC, anon, authenticated;

-- Solo mira lo que cambia. La fecha de un evento copia lo del evento, que ya se revisó.
CREATE OR REPLACE FUNCTION event_internal.guard_tournament_limits() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  if tg_op = 'INSERT' and new.event_id is not null then return null; end if;
  if not new.free_tables and new.planned_rounds > 12
    and (tg_op = 'INSERT' or new.planned_rounds <> old.planned_rounds) then
    raise exception 'tournament_rounds' using errcode = 'check_violation';
  end if;
  if char_length(new.name) > 120 and (tg_op = 'INSERT' or new.name <> old.name) then
    raise exception 'tournament_name' using errcode = 'check_violation';
  end if;
  if char_length(new.format) > 50 and (tg_op = 'INSERT' or new.format <> old.format) then
    raise exception 'tournament_format' using errcode = 'check_violation';
  end if;
  return null;
end;
$$;
REVOKE ALL ON FUNCTION event_internal.guard_tournament_limits() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_tournament_limits ON public.tournaments;
CREATE TRIGGER guard_tournament_limits AFTER INSERT OR UPDATE OF name, format, planned_rounds
  ON public.tournaments FOR EACH ROW EXECUTE FUNCTION event_internal.guard_tournament_limits();

-- AFTER y no BEFORE: save_event guarda con ON CONFLICT, que dispara BEFORE INSERT aun al editar.
CREATE OR REPLACE FUNCTION event_internal.guard_event_rounds() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  if new.planned_rounds > 12 and (tg_op = 'INSERT' or new.planned_rounds <> old.planned_rounds) then
    raise exception 'event_rounds' using errcode = 'check_violation';
  end if;
  return null;
end;
$$;
REVOKE ALL ON FUNCTION event_internal.guard_event_rounds() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_event_rounds ON public.events;
CREATE TRIGGER guard_event_rounds AFTER INSERT OR UPDATE OF planned_rounds
  ON public.events FOR EACH ROW EXECUTE FUNCTION event_internal.guard_event_rounds();

-- El torneo queda tomado: dos altas a la vez no pasan el cupo. NO KEY no choca con el bloqueo de la
-- clave foránea de la otra alta, así que no se traban entre sí.
CREATE OR REPLACE FUNCTION event_internal.guard_player_limit() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  seats integer;
begin
  select t.max_players into seats from public.tournaments t
  where t.id = new.tournament_id for no key update;
  if (select count(*) from public.players p where p.tournament_id = new.tournament_id) > seats then
    raise exception 'This tournament is full' using errcode = 'check_violation';
  end if;
  return null;
end;
$$;
REVOKE ALL ON FUNCTION event_internal.guard_player_limit() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_player_limit ON public.players;
CREATE TRIGGER guard_player_limit AFTER INSERT ON public.players
  FOR EACH ROW EXECUTE FUNCTION event_internal.guard_player_limit();

CREATE OR REPLACE FUNCTION event_internal.guard_venue_limit() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  perform 1 from public.profiles where id = new.owner_id for update;
  if (select count(*) from public.venues v where v.owner_id = new.owner_id) >= 10 then
    raise exception 'venue_limit' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
REVOKE ALL ON FUNCTION event_internal.guard_venue_limit() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_venue_limit ON public.venues;
-- Solo lo que se agrega desde la app: la copia que deja detach_venue al perder una sede compartida
-- la inserta la base, y no puede fallar (impediría borrar la sede o la cuenta de su dueño).
CREATE TRIGGER guard_venue_limit BEFORE INSERT ON public.venues
  FOR EACH ROW WHEN (current_user = 'authenticated')
  EXECUTE FUNCTION event_internal.guard_venue_limit();

CREATE OR REPLACE FUNCTION event_internal.guard_deck_limit() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  perform 1 from public.profiles where id = new.profile_id for update;
  if (select count(*) from public.decks d where d.profile_id = new.profile_id) >= 20 then
    raise exception 'deck_limit' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
REVOKE ALL ON FUNCTION event_internal.guard_deck_limit() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_deck_limit ON public.decks;
CREATE TRIGGER guard_deck_limit BEFORE INSERT ON public.decks
  FOR EACH ROW EXECUTE FUNCTION event_internal.guard_deck_limit();

COMMIT;
