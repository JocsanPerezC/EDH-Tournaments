import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { text } from './http.ts';
import { removeAvatarFiles } from './storage.ts';

type NewAvatar = { bytes: Uint8Array; type: string };

/** Foto nueva que llegó en la petición, ya validada; sin foto, `undefined`. */
export function readAvatar(body: Record<string, unknown>): NewAvatar | undefined {
  const avatar = body.avatar as { data?: unknown; type?: unknown } | undefined;
  if (!avatar) return undefined;
  const type = text(avatar.type);
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(type))
    throw new Error('La foto debe ser JPG, PNG o WebP');
  const bytes = Uint8Array.from(atob(text(avatar.data)), (char) => char.charCodeAt(0));
  if (!bytes.length || bytes.length > 2 * 1024 * 1024)
    throw new Error('La foto debe pesar como máximo 2 MB');
  return { bytes, type };
}

/** Sube o borra la foto. Devuelve su dirección, `null` si se quitó o `undefined` si no cambia. */
export async function saveAvatar(
  adminClient: SupabaseClient,
  accountId: string,
  avatar: NewAvatar | undefined,
  remove: boolean,
) {
  if (avatar) {
    const bucket = adminClient.storage.from('profile-avatars');
    const { error } = await bucket.upload(`${accountId}/avatar`, avatar.bytes, {
      upsert: true,
      contentType: avatar.type,
    });
    if (error) throw error;
    return `${bucket.getPublicUrl(`${accountId}/avatar`).data.publicUrl}?v=${Date.now()}`;
  }
  if (!remove) return undefined;
  await removeAvatarFiles(adminClient, accountId);
  return null;
}
