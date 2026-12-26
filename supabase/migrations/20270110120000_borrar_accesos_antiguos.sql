-- Los accesos a la cuenta se guardan 90 días, como los intentos fallidos. Del último de
-- cada cuenta queda solo la fecha, sin IP, lugar ni dispositivo, para que administración
-- siga viendo quién lleva tiempo sin entrar.
--
-- Requiere 20261126120000_consola_admin.sql. La primera limpieza corre la
-- madrugada siguiente a aplicarla.

BEGIN;

CREATE OR REPLACE FUNCTION public.purge_login_records() RETURNS void
    LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $$
  delete from public.login_accesses a
  where a.accessed_at < now() - interval '90 days'
    and exists (
      select from public.login_accesses later
      where later.account_id = a.account_id
        and (later.accessed_at, later.id) > (a.accessed_at, a.id)
    );
  -- DEFAULT es «no disponible» en cada columna.
  update public.login_accesses set
    ip_address = null, country = default, city = default,
    browser = default, operating_system = default, device_type = default
  where accessed_at < now() - interval '90 days';
  -- También se borran al registrar uno nuevo; aquí, aunque no haya más.
  delete from public.failed_login_attempts where attempted_at < now() - interval '90 days';
$$;
REVOKE ALL ON FUNCTION public.purge_login_records() FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.login_accesses IS
  'Inicios de sesión. purge_login_records los borra a los 90 días; del último queda la fecha.';

SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'purge-login-records';
SELECT cron.schedule('purge-login-records', '20 9 * * *', 'select public.purge_login_records()');

COMMIT;
