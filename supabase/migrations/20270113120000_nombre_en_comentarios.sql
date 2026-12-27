-- Comentarios: se guarda el nombre de quien escribe sin cuenta, para saber quién fue.
-- Con sesión iniciada no hace falta: el comentario ya queda unido a la cuenta.
--
-- Requiere 20270112120000_comentarios.sql. Se puede aplicar dos veces.

BEGIN;

ALTER TABLE public.feedback ADD COLUMN IF NOT EXISTS name text
  CHECK (char_length(name) BETWEEN 1 AND 80);

DROP FUNCTION IF EXISTS public.send_feedback(text, text, text);
CREATE OR REPLACE FUNCTION public.send_feedback(
  p_kind text,
  p_message text,
  p_name text DEFAULT '',
  p_email text DEFAULT ''
) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path TO 'public'
AS $$
declare
  account uuid := (select id from public.profiles where id = auth.uid());
  clean_message text := btrim(coalesce(p_message, ''), E' \t\r\n');
  clean_name text := nullif(btrim(coalesce(p_name, ''), E' \t\r\n'), '');
  clean_email text := nullif(btrim(coalesce(p_email, '')), '');
begin
  if p_kind is null or p_kind not in ('idea', 'problem', 'question')
    or char_length(clean_message) not between 5 and 1000
    or (account is null and clean_name is null)
    or char_length(clean_name) > 80
    or char_length(clean_email) > 254
    or clean_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'invalid_feedback';
  end if;

  delete from public.feedback where created_at < now() - interval '1 year';
  -- Cualquiera puede llamar a esta función: el límite evita que llene la base.
  if (select count(*) from public.feedback where created_at > now() - interval '1 day') >= 50 then
    raise exception 'feedback_limit';
  end if;

  insert into public.feedback (kind, message, name, email, profile_id)
  values (p_kind, clean_message, clean_name, clean_email, account);
end;
$$;
REVOKE ALL ON FUNCTION public.send_feedback(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.send_feedback(text, text, text, text)
  TO anon, authenticated, service_role;

COMMIT;
