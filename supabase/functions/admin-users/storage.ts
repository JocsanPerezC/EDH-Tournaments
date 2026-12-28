import type { SupabaseClient } from '@supabase/supabase-js';

/** Borra la carpeta de la foto de perfil: vive en Storage, fuera de la base. */
export async function removeAvatarFiles(adminClient: SupabaseClient, accountId: string) {
  const bucket = adminClient.storage.from('profile-avatars');
  const { data: files, error: listError } = await bucket.list(accountId);
  if (listError) throw listError;
  if (!files?.length) return;
  const { error: removeError } = await bucket.remove(
    files.map((file) => `${accountId}/${file.name}`),
  );
  if (removeError) throw removeError;
}

/** Tablas con imágenes de cada cuenta y dónde viven sus archivos. */
const OWNED_IMAGES = [
  { table: 'events', bucket: 'event-images' },
  { table: 'venues', bucket: 'venue-images' },
  { table: 'tournaments', bucket: 'tournament-images' },
];

/**
 * Borra las imágenes de los eventos, sedes y torneos de una cuenta. Se llama antes de eliminarla:
 * sus filas se van con ella y ya no se sabría qué archivos tenía.
 */
export async function removeOwnedImages(adminClient: SupabaseClient, ownerId: string) {
  for (const { table, bucket } of OWNED_IMAGES) {
    const { data, error } = await adminClient.from(table).select('*').eq('owner_id', ownerId);
    if (error) throw error;
    // `*` y no las columnas: solo los torneos tienen foto de ganadores, y la base puede no tenerla aún.
    const paths = (data ?? [])
      .flatMap((row) => [row.image_path, row.winners_image_path])
      .filter((path): path is string => typeof path === 'string');
    if (!paths.length) continue;
    const { error: removeError } = await adminClient.storage.from(bucket).remove(paths);
    if (removeError) throw removeError;
  }
}
