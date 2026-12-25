-- Errores de la app (docs/decisions/0017-registro-de-errores.md).
-- La app avisa los fallos inesperados con report_app_error, con o sin sesión. Los
-- iguales se agrupan en una fila que cuenta las veces. Se guardan sin correos,
-- identificadores, tokens ni códigos de inscripción, y solo los lee y los marca
-- como resueltos un superadministrador, en Administración → Errores.
--
-- Requiere solo las migraciones base del 2026-10-29. Se puede aplicar dos veces.

BEGIN;

CREATE TABLE IF NOT EXISTS public.app_errors (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  fingerprint text NOT NULL UNIQUE,
  kind text NOT NULL CHECK (kind IN ('render', 'script', 'request')),
  message text NOT NULL,
  stack text NOT NULL DEFAULT '',
  route text NOT NULL DEFAULT '',
  version text NOT NULL DEFAULT '',
  browser text NOT NULL DEFAULT '',
  occurrences integer NOT NULL DEFAULT 1,
  -- Última cuenta a la que le pasó, para poder preguntarle.
  last_profile_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE INDEX IF NOT EXISTS app_errors_last_seen_idx ON public.app_errors (last_seen_at DESC);
CREATE INDEX IF NOT EXISTS app_errors_profile_idx ON public.app_errors (last_profile_id);

ALTER TABLE public.app_errors ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "super admin read app errors" ON public.app_errors;
CREATE POLICY "super admin read app errors" ON public.app_errors FOR SELECT TO authenticated
  USING (public.is_super_admin());
DROP POLICY IF EXISTS "super admin resolve app errors" ON public.app_errors;
CREATE POLICY "super admin resolve app errors" ON public.app_errors FOR UPDATE TO authenticated
  USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

REVOKE ALL ON TABLE public.app_errors FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE (resolved_at) ON TABLE public.app_errors TO authenticated;
GRANT ALL ON TABLE public.app_errors TO service_role;

-- Quita lo que identifica a alguien o da acceso a algo.
CREATE OR REPLACE FUNCTION public.scrub_error_text(value text, max_length integer) RETURNS text
  LANGUAGE sql IMMUTABLE
  SET search_path TO 'public'
AS $$
  select left(
    regexp_replace(
      regexp_replace(
        regexp_replace(
          regexp_replace(
            regexp_replace(left(coalesce(value, ''), 20000), '\?[^[:space:])"'']+', '', 'g'),
            '[^[:space:]@"''(=]+@[^[:space:]@"''()]+\.[a-z]{2,}', '[correo]', 'gi'),
          'eyJ[A-Za-z0-9_.-]+', '[token]', 'g'),
        '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', '[id]', 'gi'),
      -- Torneo público, perfil y código de inscripción.
      '/(t|u|unirse)/[^/[:space:]]+', '/\1/[id]', 'g'),
    max_length);
$$;
REVOKE ALL ON FUNCTION public.scrub_error_text(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.scrub_error_text(text, integer) TO service_role;

CREATE OR REPLACE FUNCTION public.report_app_error(
  p_kind text,
  p_message text,
  p_stack text DEFAULT '',
  p_route text DEFAULT '',
  p_version text DEFAULT '',
  p_browser text DEFAULT ''
) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path TO 'public'
AS $$
declare
  clean_message text := public.scrub_error_text(p_message, 500);
  clean_route text := public.scrub_error_text(p_route, 200);
  account uuid := (select id from public.profiles where id = auth.uid());
  error_key text;
begin
  if p_kind is null or p_kind not in ('render', 'script', 'request') or btrim(clean_message) = '' then
    return;
  end if;
  -- Mismo tipo, pantalla y mensaje, sin contar los números que cambian.
  error_key := md5(p_kind || '|' || clean_route || '|' || regexp_replace(clean_message, '[0-9]+', '#', 'g'));

  if not exists (select from public.app_errors where fingerprint = error_key) then
    delete from public.app_errors where last_seen_at < now() - interval '90 days';
    -- Cualquiera puede llamar a esta función: el límite evita que llene la base.
    if (select count(*) from public.app_errors where first_seen_at > now() - interval '1 day') >= 100 then
      return;
    end if;
  end if;

  insert into public.app_errors as saved
    (fingerprint, kind, message, stack, route, version, browser, last_profile_id)
  values (
    error_key, p_kind, clean_message, public.scrub_error_text(p_stack, 3000), clean_route,
    left(coalesce(p_version, ''), 40), left(coalesce(p_browser, ''), 80), account
  )
  on conflict (fingerprint) do update set
    occurrences = saved.occurrences + 1,
    last_seen_at = now(),
    message = excluded.message,
    stack = excluded.stack,
    version = excluded.version,
    browser = excluded.browser,
    last_profile_id = coalesce(excluded.last_profile_id, saved.last_profile_id),
    -- Si vuelve a pasar, no estaba resuelto.
    resolved_at = null;
end;
$$;
REVOKE ALL ON FUNCTION public.report_app_error(text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.report_app_error(text, text, text, text, text, text)
  TO anon, authenticated, service_role;

COMMIT;
