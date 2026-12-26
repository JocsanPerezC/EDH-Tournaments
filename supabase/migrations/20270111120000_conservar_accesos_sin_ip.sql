-- A los 90 días se borra solo la IP de cada acceso. La fecha, el lugar aproximado y el
-- dispositivo se conservan mientras exista la cuenta, para ver de dónde entra la gente.
--
-- Requiere 20270110120000_borrar_accesos_antiguos.sql, que borraba el acceso completo. La
-- tarea diaria es la misma: aquí solo cambia lo que hace.

BEGIN;

CREATE OR REPLACE FUNCTION public.purge_login_records() RETURNS void
    LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $$
  update public.login_accesses set ip_address = null
  where accessed_at < now() - interval '90 days' and ip_address is not null;
  -- También se borran al registrar uno nuevo; aquí, aunque no haya más.
  delete from public.failed_login_attempts where attempted_at < now() - interval '90 days';
$$;
REVOKE ALL ON FUNCTION public.purge_login_records() FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.login_accesses IS
  'Inicios de sesión. purge_login_records borra la IP a los 90 días; lo demás se conserva.';

COMMIT;
