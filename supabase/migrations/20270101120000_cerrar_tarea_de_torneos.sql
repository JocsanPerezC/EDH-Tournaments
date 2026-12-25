-- Cierra finalize_idle_tournaments a la API: es una tarea de pg_cron.
--
-- La migración 20261102150000 le quitó el permiso a PUBLIC, pero Supabase otorga EXECUTE a anon y
-- authenticated en cada función nueva de public, así que cualquiera podía ejecutarla. pg_cron la
-- corre como dueño de la base y no se ve afectado. Se puede aplicar más de una vez.
--
-- Depende de 20261102150000_cierre_automatico_de_torneos.sql.

REVOKE ALL ON FUNCTION public.finalize_idle_tournaments() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_idle_tournaments() TO service_role;
