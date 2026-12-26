-- Un superadministrador puede corregir el nombre, la descripción y el precio de
-- cualquier evento (docs/decisions/0016-moderacion-de-eventos-y-sedes.md). Fechas,
-- sede, reglas y cupos siguen siendo solo del organizador: cambiarlos puede crear o
-- mover jornadas con gente inscrita. Los torneos ya creados conservan su nombre.
--
-- Requiere 20270103120000_editar_sedes_en_administracion.sql.

BEGIN;

ALTER TABLE public.admin_audit_log DROP CONSTRAINT IF EXISTS admin_audit_log_action_check;
ALTER TABLE public.admin_audit_log ADD CONSTRAINT admin_audit_log_action_check CHECK (action = ANY (ARRAY[
  'account.created', 'account.role_chosen', 'account.updated', 'account.role_changed',
  'account.deleted', 'account.closed', 'account.suspended', 'account.unsuspended',
  'tournament.created', 'tournament.finished', 'tournament.deleted',
  'event.created', 'event.updated', 'event.finished', 'event.deleted', 'event.hidden',
  'event.shown', 'event.image_removed',
  'venue.created', 'venue.updated', 'venue.deleted', 'venue.hidden', 'venue.shown'
]));

CREATE OR REPLACE FUNCTION public.admin_update_event(
  event_id uuid, name text, information text, price text
) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  series public.events%rowtype;
begin
  if not public.is_super_admin() then raise exception 'admin_forbidden'; end if;
  -- Los límites de longitud son las restricciones de la tabla.
  update public.events e set name = btrim($2), information = btrim($3), price = btrim($4)
  where e.id = $1 and (e.name, e.information, e.price)
    is distinct from (btrim($2), btrim($3), btrim($4))
  returning e.* into series;
  if not found then
    if not exists (select from public.events e where e.id = $1) then
      raise exception 'admin_not_applicable';
    end if;
    return; -- Sin cambios: no hay nada que registrar.
  end if;
  perform event_internal.audit('event.updated', series.id, series.name, series.owner_id);
end;
$$;
REVOKE ALL ON FUNCTION public.admin_update_event(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_event(uuid, text, text, text) TO authenticated;

COMMIT;
