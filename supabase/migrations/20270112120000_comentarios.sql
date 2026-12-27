-- Comentarios de la gente (portada → «¿Otra duda o una idea?»).
-- Cualquiera, con o sin cuenta, manda una idea, un problema o una pregunta con
-- send_feedback, y deja su correo solo si quiere respuesta. Los lee, los marca como
-- atendidos y los borra un superadministrador, en Administración → Comentarios. Se borran
-- al cumplir un año, y también al eliminar la cuenta que los envió.
--
-- Requiere solo las migraciones base del 2026-10-29. Se puede aplicar dos veces.

BEGIN;

CREATE TABLE IF NOT EXISTS public.feedback (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('idea', 'problem', 'question')),
  message text NOT NULL CHECK (char_length(message) BETWEEN 5 AND 1000),
  email text CHECK (char_length(email) <= 254),
  profile_id uuid REFERENCES public.profiles (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE INDEX IF NOT EXISTS feedback_created_idx ON public.feedback (created_at DESC);
CREATE INDEX IF NOT EXISTS feedback_profile_idx ON public.feedback (profile_id);

ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "super admin read feedback" ON public.feedback;
CREATE POLICY "super admin read feedback" ON public.feedback FOR SELECT TO authenticated
  USING (public.is_super_admin());
DROP POLICY IF EXISTS "super admin resolve feedback" ON public.feedback;
CREATE POLICY "super admin resolve feedback" ON public.feedback FOR UPDATE TO authenticated
  USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
DROP POLICY IF EXISTS "super admin delete feedback" ON public.feedback;
CREATE POLICY "super admin delete feedback" ON public.feedback FOR DELETE TO authenticated
  USING (public.is_super_admin());

REVOKE ALL ON TABLE public.feedback FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE (resolved_at), DELETE ON TABLE public.feedback TO authenticated;
GRANT ALL ON TABLE public.feedback TO service_role;

CREATE OR REPLACE FUNCTION public.send_feedback(
  p_kind text,
  p_message text,
  p_email text DEFAULT ''
) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path TO 'public'
AS $$
declare
  clean_message text := btrim(coalesce(p_message, ''), E' \t\r\n');
  clean_email text := nullif(btrim(coalesce(p_email, '')), '');
begin
  if p_kind is null or p_kind not in ('idea', 'problem', 'question')
    or char_length(clean_message) not between 5 and 1000
    or char_length(clean_email) > 254
    or clean_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'invalid_feedback';
  end if;

  delete from public.feedback where created_at < now() - interval '1 year';
  -- Cualquiera puede llamar a esta función: el límite evita que llene la base.
  if (select count(*) from public.feedback where created_at > now() - interval '1 day') >= 50 then
    raise exception 'feedback_limit';
  end if;

  insert into public.feedback (kind, message, email, profile_id)
  values (p_kind, clean_message, clean_email, (select id from public.profiles where id = auth.uid()));
end;
$$;
REVOKE ALL ON FUNCTION public.send_feedback(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.send_feedback(text, text, text)
  TO anon, authenticated, service_role;

COMMIT;
