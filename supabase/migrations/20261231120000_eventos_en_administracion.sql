-- Eventos y sedes en Administración (docs/decisions/0016-moderacion-de-eventos-y-sedes.md).
-- Los administradores pueden leer eventos y sedes. Un superadministrador puede
-- ocultarlos y quitar la imagen de un evento. La actividad registra además las
-- altas, los cierres y las bajas de eventos y sedes, y distingue los torneos que
-- crea un evento de los que crea una persona.
--
-- Requiere 20261126120000_consola_admin.sql, 20261201120000_actividad_completa.sql,
-- 20261223120000_eventos.sql, 20261224120000_sedes.sql,
-- 20261225120000_directorio_de_sedes.sql y 20261228120000_imagen_de_evento.sql.
-- Redefine completas audit_tournament_created y audit_admin_tournament_delete.

BEGIN;

-- 1. Lectura -------------------------------------------------------------------

DROP POLICY IF EXISTS "admin read events" ON public.events;
CREATE POLICY "admin read events" ON public.events FOR SELECT TO authenticated
  USING (public.is_admin());
DROP POLICY IF EXISTS "admin read venues" ON public.venues;
CREATE POLICY "admin read venues" ON public.venues FOR SELECT TO authenticated
  USING (public.is_admin());

-- 2. Ocultar -------------------------------------------------------------------

-- Ocultar un evento lo vuelve privado y recuerda la visibilidad que tenía, para
-- devolvérsela después. La restricción impide que el organizador lo publique
-- mientras siga oculto, sin tocar save_event ni las funciones que leen eventos.
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS hidden_visibility text;
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_hidden_check;
ALTER TABLE public.events ADD CONSTRAINT events_hidden_check CHECK (
  hidden_visibility IS NULL OR
  (hidden_visibility IN ('public', 'unlisted') AND visibility = 'private')
);

-- El dueño no puede escribir hidden: venues concede permisos por columna.
ALTER TABLE public.venues ADD COLUMN IF NOT EXISTS hidden boolean NOT NULL DEFAULT false;
ALTER TABLE public.venues DROP CONSTRAINT IF EXISTS venues_hidden_check;
ALTER TABLE public.venues ADD CONSTRAINT venues_hidden_check CHECK (NOT (hidden AND is_public));

-- 3. Actividad -----------------------------------------------------------------

ALTER TABLE public.admin_audit_log DROP CONSTRAINT IF EXISTS admin_audit_log_action_check;
ALTER TABLE public.admin_audit_log ADD CONSTRAINT admin_audit_log_action_check CHECK (action = ANY (ARRAY[
  'account.created', 'account.role_chosen', 'account.updated', 'account.role_changed',
  'account.deleted', 'account.closed', 'account.suspended', 'account.unsuspended',
  'tournament.created', 'tournament.finished', 'tournament.deleted',
  'event.created', 'event.finished', 'event.deleted', 'event.hidden', 'event.shown',
  'event.image_removed',
  'venue.created', 'venue.deleted', 'venue.hidden', 'venue.shown'
]));
ALTER TABLE public.admin_audit_log DROP CONSTRAINT IF EXISTS admin_audit_log_target_type_check;
ALTER TABLE public.admin_audit_log ADD CONSTRAINT admin_audit_log_target_type_check
  CHECK (target_type = ANY (ARRAY['account', 'tournament', 'event', 'venue']));

-- El tipo de objetivo es la primera parte de la acción. Registrar nunca impide la
-- acción: si el insert falla, avisa y sigue.
CREATE OR REPLACE FUNCTION event_internal.audit(action text, target uuid, label text, owner uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  insert into public.admin_audit_log
    (actor_id, actor_label, action, target_type, target_id, target_label, details)
  values (
    auth.uid(), coalesce(public.audit_account_label(auth.uid()), ''),
    $1, split_part($1, '.', 1), $2::text, $3,
    jsonb_build_object('ownerId', $4, 'owner', coalesce(public.audit_account_label($4), ''))
  );
exception when others then
  raise warning 'admin_audit_log %: %', $1, sqlerrm;
end;
$$;
REVOKE ALL ON FUNCTION event_internal.audit(text, uuid, text, uuid) FROM PUBLIC, anon, authenticated;

-- Sirve para events y venues; tg_argv[0] es 'event' o 'venue'.
CREATE OR REPLACE FUNCTION event_internal.audit_change() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  if tg_op = 'INSERT' then
    perform event_internal.audit(tg_argv[0] || '.created', new.id, new.name, new.owner_id);
  elsif tg_op = 'UPDATE' then
    perform event_internal.audit(tg_argv[0] || '.finished', new.id, new.name, new.owner_id);
  -- Cascada al eliminar la cuenta dueña: la eliminación de la cuenta ya queda registrada.
  elsif exists (select from public.profiles where id = old.owner_id) then
    perform event_internal.audit(tg_argv[0] || '.deleted', old.id, old.name, old.owner_id);
  end if;
  return null;
end;
$$;
REVOKE ALL ON FUNCTION event_internal.audit_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS audit_event ON public.events;
CREATE TRIGGER audit_event AFTER INSERT OR DELETE ON public.events
  FOR EACH ROW EXECUTE FUNCTION event_internal.audit_change('event');
DROP TRIGGER IF EXISTS audit_event_finished ON public.events;
CREATE TRIGGER audit_event_finished AFTER UPDATE ON public.events
  FOR EACH ROW WHEN (new.status = 'ended' AND old.status <> 'ended')
  EXECUTE FUNCTION event_internal.audit_change('event');
DROP TRIGGER IF EXISTS audit_venue ON public.venues;
CREATE TRIGGER audit_venue AFTER INSERT OR DELETE ON public.venues
  FOR EACH ROW EXECUTE FUNCTION event_internal.audit_change('venue');

-- Versión anterior en 20261201120000: un torneo generado por un evento queda sin
-- responsable, con details.automatic y el nombre del evento.
CREATE OR REPLACE FUNCTION public.audit_tournament_created() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  actor uuid := case when new.event_id is null then coalesce(auth.uid(), new.owner_id) end;
begin
  begin
    insert into public.admin_audit_log
      (actor_id, actor_label, action, target_type, target_id, target_label, details)
    values (
      actor,
      coalesce(public.audit_account_label(actor), ''),
      'tournament.created',
      'tournament',
      new.id::text,
      new.name,
      jsonb_build_object(
        'ownerId', new.owner_id,
        'owner', coalesce(public.audit_account_label(new.owner_id), ''),
        'format', new.format,
        'automatic', new.event_id is not null,
        'event', (select e.name from public.events e where e.id = new.event_id)
      )
    );
  exception when others then
    raise warning 'admin_audit_log tournament.created: %', sqlerrm;
  end;
  return new;
end;
$$;
REVOKE ALL ON FUNCTION public.audit_tournament_created() FROM PUBLIC, anon, authenticated;

-- Versión anterior en 20261201120000: no repite el borrado de cada torneo cuando se
-- elimina su evento, y marca como automático el retiro de una fecha que no se jugó.
CREATE OR REPLACE FUNCTION public.audit_admin_tournament_delete() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  actor uuid := auth.uid();
begin
  -- Cascada al eliminar la cuenta dueña o el evento: esa eliminación ya queda registrada.
  if not exists (select 1 from public.profiles where id = old.owner_id)
    or (old.event_id is not null and not exists (select 1 from public.events where id = old.event_id))
  then
    return old;
  end if;
  begin
    insert into public.admin_audit_log
      (actor_id, actor_label, action, target_type, target_id, target_label, details)
    values (
      actor,
      coalesce(public.audit_account_label(actor), ''),
      'tournament.deleted',
      'tournament',
      old.id::text,
      old.name,
      jsonb_build_object(
        'ownerId', old.owner_id,
        'owner', coalesce(public.audit_account_label(old.owner_id), ''),
        'status', old.status,
        'byAdmin', actor is not null and actor <> old.owner_id,
        'automatic', actor is null and old.event_id is not null
      )
    );
  exception when others then
    raise warning 'admin_audit_log tournament.deleted: %', sqlerrm;
  end;
  return old;
end;
$$;
REVOKE ALL ON FUNCTION public.audit_admin_tournament_delete() FROM PUBLIC, anon, authenticated;

-- 4. Moderación, solo superadministración ----------------------------------------

CREATE OR REPLACE FUNCTION public.admin_set_event_hidden(event_id uuid, hidden boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  series public.events%rowtype;
begin
  if not public.is_super_admin() then raise exception 'admin_forbidden'; end if;
  -- El mismo bloqueo que save_event y el proceso automático.
  update public.events e set
    hidden_visibility = case when $2 then e.visibility end,
    visibility = case when $2 then 'private' else e.hidden_visibility end
  where e.id = $1 and case when $2
    then e.hidden_visibility is null and e.visibility <> 'private'
    else e.hidden_visibility is not null end
  returning e.* into series;
  if not found then raise exception 'admin_not_applicable'; end if;

  -- Sus torneos siguen siempre la visibilidad del evento, como en save_event.
  update public.tournaments t set is_public = (series.visibility = 'public')
  where t.event_id = series.id and t.is_public <> (series.visibility = 'public');
  perform event_internal.audit(case when $2 then 'event.hidden' else 'event.shown' end,
    series.id, series.name, series.owner_id);
end;
$$;
REVOKE ALL ON FUNCTION public.admin_set_event_hidden(uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_event_hidden(uuid, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_venue_hidden(venue_id uuid, hidden boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  place public.venues%rowtype;
begin
  if not public.is_super_admin() then raise exception 'admin_forbidden'; end if;
  -- Solo se oculta una sede pública, así que al mostrarla vuelve a ser pública.
  update public.venues v set hidden = $2, is_public = not $2
  where v.id = $1 and v.hidden <> $2 and v.is_public = $2
  returning v.* into place;
  if not found then raise exception 'admin_not_applicable'; end if;
  perform event_internal.audit(case when $2 then 'venue.hidden' else 'venue.shown' end,
    place.id, place.name, place.owner_id);
end;
$$;
REVOKE ALL ON FUNCTION public.admin_set_venue_hidden(uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_venue_hidden(uuid, boolean) TO authenticated;

-- Devuelve la ruta anterior para que el cliente borre ese archivo, como set_event_image.
CREATE OR REPLACE FUNCTION public.admin_remove_event_image(event_id uuid) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  series public.events%rowtype;
begin
  if not public.is_super_admin() then raise exception 'admin_forbidden'; end if;
  select e.* into series from public.events e
  where e.id = $1 and e.image_path is not null for update;
  if not found then raise exception 'admin_not_applicable'; end if;
  update public.events e set image_path = null where e.id = $1;
  perform event_internal.audit('event.image_removed', series.id, series.name, series.owner_id);
  return series.image_path;
end;
$$;
REVOKE ALL ON FUNCTION public.admin_remove_event_image(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_remove_event_image(uuid) TO authenticated;

-- El bucket es público: sin borrar el archivo, su dirección seguiría abriendo la
-- imagen. Storage necesita SELECT para borrar.
DROP POLICY IF EXISTS "super admins read event images" ON storage.objects;
CREATE POLICY "super admins read event images" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'event-images' AND public.is_super_admin());
DROP POLICY IF EXISTS "super admins delete event images" ON storage.objects;
CREATE POLICY "super admins delete event images" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'event-images' AND public.is_super_admin());

COMMIT;
