import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';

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

// Las imágenes de eventos viven en Storage: se borran antes que la cuenta para no dejarlas huérfanas.
export async function removeEventImages(adminClient: SupabaseClient, ownerId: string) {
  const { data, error } = await adminClient
    .from('events')
    .select('image_path')
    .eq('owner_id', ownerId)
    .not('image_path', 'is', null);
  // 42703: la base todavía no tiene la migración de imágenes, así que no hay nada que borrar.
  if (error?.code === '42703') return;
  if (error) throw error;
  const paths = (data ?? []).map((event) => event.image_path as string);
  if (!paths.length) return;
  const { error: removeError } = await adminClient.storage.from('event-images').remove(paths);
  if (removeError) throw removeError;
}
