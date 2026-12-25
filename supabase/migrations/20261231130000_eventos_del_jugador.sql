-- Eventos del jugador en /estadisticas (docs/decisions/0012-eventos.md).
-- Devuelve los eventos en los que la cuenta está inscrita, con sus torneos
-- finalizados. La app calcula el puesto con el mismo código que la página del
-- evento, para que las dos clasificaciones siempre coincidan.
--
-- Requiere 20261223120000_eventos.sql y 20261225120000_directorio_de_sedes.sql.
-- Solo agrega una función: no cambia tablas ni permisos existentes.

-- Quien participó ya puede leer estos torneos con get_event, aunque el evento sea
-- privado. «me» es el identificador que esa función le da a la cuenta en cada evento.
-- Los 20 eventos con actividad más reciente acotan el tamaño de la respuesta.
CREATE OR REPLACE FUNCTION public.get_my_events() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', e.id, 'name', e.name, 'format', e.format,
    'status', e.status, 'endsOn', e.ends_on, 'timeZone', e.time_zone, 'target', e.target,
    'me', encode(sha256(uuid_send(e.id) || uuid_send(auth.uid())), 'hex'),
    'tournaments', (
      select jsonb_agg(event_internal.tournament_snapshot(t, true) order by t.event_date)
      from public.tournaments t where t.event_id = e.id and t.status = 'finalizado'
    )
  ) order by mine.latest desc, e.id), '[]'::jsonb)
  from (
    select t.event_id, max(t.event_date) as latest
    from public.players p join public.tournaments t on t.id = p.tournament_id
    where p.profile_id = auth.uid() and t.event_id is not null and t.status = 'finalizado'
    group by t.event_id
    order by latest desc, t.event_id
    limit 20
  ) mine
  join public.events e on e.id = mine.event_id;
$$;
REVOKE ALL ON FUNCTION public.get_my_events() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_events() TO authenticated;
