-- Fija el search_path de las dos funciones que no lo tenían (aviso
-- `function_search_path_mutable` de Supabase): así siempre usan las tablas de `public`,
-- sin depender de la configuración de quien las llama. No cambia lo que hacen.
--
-- No depende de otras migraciones pendientes.

BEGIN;

ALTER FUNCTION public.masked_ip(text) SET search_path TO 'public';
ALTER FUNCTION public.prevent_duplicate_round_assignment() SET search_path TO 'public';

COMMIT;
