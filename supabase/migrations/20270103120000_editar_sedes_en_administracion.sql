-- Un superadministrador puede corregir los datos de cualquier sede
-- (docs/decisions/0016-moderacion-de-eventos-y-sedes.md). Queda registrado en
-- Actividad. No cambia de dueño ni puede escribir `hidden`: venues concede permisos
-- por columna, y ocultar sigue pasando por admin_set_venue_hidden.
--
-- Requiere 20261231120000_eventos_en_administracion.sql.

BEGIN;

DROP POLICY IF EXISTS "super admin update venues" ON public.venues;
CREATE POLICY "super admin update venues" ON public.venues FOR UPDATE TO authenticated
  USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

ALTER TABLE public.admin_audit_log DROP CONSTRAINT IF EXISTS admin_audit_log_action_check;
ALTER TABLE public.admin_audit_log ADD CONSTRAINT admin_audit_log_action_check CHECK (action = ANY (ARRAY[
  'account.created', 'account.role_chosen', 'account.updated', 'account.role_changed',
  'account.deleted', 'account.closed', 'account.suspended', 'account.unsuspended',
  'tournament.created', 'tournament.finished', 'tournament.deleted',
  'event.created', 'event.finished', 'event.deleted', 'event.hidden', 'event.shown',
  'event.image_removed',
  'venue.created', 'venue.updated', 'venue.deleted', 'venue.hidden', 'venue.shown'
]));

-- Solo registra los cambios hechos por otra cuenta: los del dueño son de rutina.
CREATE OR REPLACE FUNCTION event_internal.audit_venue_edit() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  if auth.uid() is not null and auth.uid() <> new.owner_id then
    perform event_internal.audit('venue.updated', new.id, new.name, new.owner_id);
  end if;
  return null;
end;
$$;
REVOKE ALL ON FUNCTION event_internal.audit_venue_edit() FROM PUBLIC, anon, authenticated;

-- Ocultar y mostrar cambian `hidden` y ya tienen su propia entrada.
DROP TRIGGER IF EXISTS audit_venue_edit ON public.venues;
CREATE TRIGGER audit_venue_edit AFTER UPDATE ON public.venues
  FOR EACH ROW WHEN (old.* IS DISTINCT FROM new.* AND old.hidden = new.hidden)
  EXECUTE FUNCTION event_internal.audit_venue_edit();

COMMIT;
