import { loadSupabase } from '@/lib/supabase/client';

type Client = NonNullable<Awaited<ReturnType<typeof loadSupabase>>>;
export type ImageBucket = 'event-images' | 'tournament-images' | 'venue-images';

/** Dirección pública de una imagen guardada como ruta. */
export const imageUrl = (db: Client, bucket: ImageBucket, path: unknown) =>
  typeof path === 'string' && path
    ? db.storage.from(bucket).getPublicUrl(path).data.publicUrl
    : undefined;

/**
 * Fotos de un torneo que hay que borrar con él. La fila se pide con `*`: nombrar una columna que
 * la base aún no tiene haría fallar la consulta.
 */
export const tournamentImagePaths = (
  row: { image_path?: string | null; winners_image_path?: string | null } | null | undefined,
) => [row?.image_path, row?.winners_image_path].filter((path) => typeof path === 'string');

/** Un archivo que no se pudo borrar queda sin uso y no afecta a nadie. */
export async function discardImages(
  db: Client,
  bucket: ImageBucket,
  paths: (string | null | undefined)[],
) {
  const saved = paths.filter((path) => path != null);
  if (saved.length)
    await db.storage
      .from(bucket)
      .remove(saved)
      .catch(() => undefined);
}

/**
 * Sube la imagen nueva, la guarda con `save` (que devuelve la ruta anterior) y borra el archivo
 * que quedó sin uso. Con `null` solo quita la guardada. Devuelve la ruta nueva.
 */
export async function replaceImage(
  db: Client,
  bucket: ImageBucket,
  folder: string,
  image: Blob | null,
  save: (path: string | null) => Promise<string | null>,
) {
  // Un nombre nuevo por imagen evita que se siga viendo la anterior en caché.
  const path = image && `${folder}/${crypto.randomUUID()}`;
  if (image) {
    const { error } = await db.storage
      .from(bucket)
      .upload(path!, image, { contentType: image.type });
    if (error) throw error;
  }
  let previous: string | null;
  try {
    previous = await save(path);
  } catch (error) {
    await discardImages(db, bucket, [path]);
    throw error;
  }
  await discardImages(db, bucket, [previous]);
  return path;
}

/** En el modo demo la imagen se guarda dentro del navegador. */
export function dataUrl(image: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(image);
  });
}
