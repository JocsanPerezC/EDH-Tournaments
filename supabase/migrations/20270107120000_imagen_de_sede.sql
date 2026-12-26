-- Foto opcional de una sede. Sigue el diseño de 20270106120000_imagen_de_torneo.sql,
-- pero sin función: venues ya concede permisos por columna y sus políticas solo dejan
-- escribir a su dueño y a un superadministrador (que queda registrado como venue.updated).
--
-- Requiere 20270103120000_editar_sedes_en_administracion.sql. Redefine la vista
-- event_internal.published_venues y solo agrega imagePath.

BEGIN;

-- Se guarda la ruta en Storage y no una dirección, para que nadie pueda mostrar una
-- imagen de otro sitio. La carpeta es la sede, no la cuenta.
ALTER TABLE public.venues ADD COLUMN IF NOT EXISTS image_path text;
ALTER TABLE public.venues DROP CONSTRAINT IF EXISTS venues_image_path_check;
ALTER TABLE public.venues ADD CONSTRAINT venues_image_path_check
  CHECK (image_path ~ ('^' || id::text || '/[0-9a-f-]{36}$'));
GRANT UPDATE (image_path) ON public.venues TO authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('venue-images', 'venue-images', true, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- El bucket público sirve cada imagen por su dirección sin necesitar una política de
-- lectura. Así nadie puede listar las de las sedes privadas.
DROP POLICY IF EXISTS "organizers upload venue images" ON storage.objects;
CREATE POLICY "organizers upload venue images" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'venue-images'
  AND (storage.foldername(name))[1] IN (
    SELECT v.id::text FROM public.venues v
    WHERE (v.owner_id = auth.uid() AND public.is_organizer()) OR public.is_super_admin()
  )
);

-- Por autor y no por sede, para poder borrar el archivo de una sede ya eliminada.
-- Storage necesita SELECT para borrar.
DROP POLICY IF EXISTS "authors read venue images" ON storage.objects;
CREATE POLICY "authors read venue images" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'venue-images' AND (owner_id = auth.uid()::text OR public.is_super_admin()));
DROP POLICY IF EXISTS "authors delete venue images" ON storage.objects;
CREATE POLICY "authors delete venue images" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'venue-images' AND (owner_id = auth.uid()::text OR public.is_super_admin()));

CREATE OR REPLACE VIEW event_internal.published_venues AS
  SELECT v.id, v.name, event_internal.venue_contact(v) || jsonb_build_object(
    'id', v.id, 'name', v.name, 'country', v.country, 'province', v.province,
    'canton', v.canton, 'isPublic', true, 'imagePath', v.image_path
  ) AS info
  FROM public.venues v JOIN public.profiles p ON p.id = v.owner_id
  WHERE v.is_public AND p.role_locked AND p.role = 'organizer' AND p.suspended_at IS NULL;
REVOKE ALL ON event_internal.published_venues FROM PUBLIC, anon, authenticated;

COMMIT;
