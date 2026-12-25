-- Nombre de jornada con número y total, «Liga · Fecha 6 de 8»
-- (docs/decisions/0014-directorio-de-sedes.md). Requiere
-- 20261225120000_directorio_de_sedes.sql. Redefine generate_today completa y
-- solo cambia el título con naming = 'number'. No renombra las ya creadas.

CREATE OR REPLACE FUNCTION event_internal.generate_today(e public.events) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  today date := (now() at time zone e.time_zone)::date;
  tid uuid;
  edition integer;
  title text;
  attempts integer := 0;
begin
  if e.status <> 'active' or not event_internal.scheduled(e, today)
    or exists (select from public.event_exceptions where event_id = e.id and event_date = today)
    or exists (select from public.tournaments where event_id = e.id and event_date = today)
    or (e.target is not null and (select count(*) from public.tournaments where event_id = e.id) >= e.target)
    or not exists (
      select from public.profiles where id = e.owner_id and role_locked and role = 'organizer' and suspended_at is null
    )
  then return; end if;

  -- El proceso y el guardado tienen bloqueada la serie. Las jornadas retiradas
  -- sin jugar no reservan un número y nunca se renumeran las que ya existen.
  select coalesce(max(t.event_number), 0) + 1 into edition
  from public.tournaments t where t.event_id = e.id;
  title := case e.naming
    when 'date' then e.name || ' · ' || to_char(today, 'DD/MM/YYYY')
    when 'number' then e.name || ' · Fecha ' || edition ||
      case when edition <= e.target then ' de ' || e.target else '' end
    else e.name
  end;

  insert into public.tournaments (
    event_id, event_date, event_starts_at, event_number, owner_id, name, information, format, planned_rounds,
    max_players, max_tables, status, is_public, tracks_kills, tracks_first_blood,
    tracks_win_method, win_methods, max_bracket, rule_tags
  ) values (
    e.id, today, (today + e.start_time) at time zone e.time_zone, edition, e.owner_id, title,
    e.information, e.format, e.planned_rounds, e.max_players, e.max_tables, 'activo',
    e.visibility = 'public', e.tracks_kills, e.tracks_first_blood, e.tracks_win_method,
    e.win_methods, e.max_bracket, e.rule_tags
  ) on conflict (event_id, event_date) where event_id is not null do nothing returning id into tid;
  if tid is null then return; end if;

  -- Mismo formato que create_or_rotate_tournament_join_link. El cron no tiene
  -- sesión de usuario y no puede usar la RPC del organizador.
  loop
    begin
      insert into public.tournament_join_links (tournament_id, token, code)
      values (tid, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
              public.generate_tournament_join_code());
      return;
    exception when unique_violation then
      attempts := attempts + 1;
      if attempts >= 10 then raise; end if;
    end;
  end loop;
end;
$$;
REVOKE ALL ON FUNCTION event_internal.generate_today(public.events) FROM PUBLIC, anon, authenticated;
