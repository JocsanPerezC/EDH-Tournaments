import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { json, text } from './http.ts';
import { removeAvatarFiles, removeOwnedImages } from './storage.ts';

/** La persona elimina su propia cuenta. */
export async function closeOwnAccount(
  adminClient: SupabaseClient,
  accountId: string,
  body: Record<string, unknown>,
) {
  if (text(body.confirmation) !== 'ELIMINAR')
    throw new Error('Escribe ELIMINAR para confirmar la eliminación de tu cuenta');

  const { count: ownedTournaments, error: tournamentsError } = await adminClient
    .from('tournaments')
    .select('id', { count: 'exact', head: true })
    .eq('owner_id', accountId);
  if (tournamentsError) throw tournamentsError;
  if ((ownedTournaments ?? 0) > 0)
    throw new Error(
      'No puedes eliminar tu cuenta mientras tengas torneos. Elimínalos antes de continuar; la transferencia aún no está disponible.',
    );

  await removeAvatarFiles(adminClient, accountId);
  await removeOwnedImages(adminClient, accountId);

  const { error: unlinkPlayersError } = await adminClient
    .from('players')
    .update({ profile_id: null, avatar_url: null })
    .eq('profile_id', accountId);
  if (unlinkPlayersError) throw unlinkPlayersError;

  // Nombre visible antes de borrar el perfil, para el registro de Actividad.
  const { data: closingProfile } = await adminClient
    .from('profiles')
    .select('display_name, nickname')
    .eq('id', accountId)
    .maybeSingle();
  const closingLabel = closingProfile?.nickname || closingProfile?.display_name || '';

  const { error } = await adminClient.auth.admin.deleteUser(accountId);
  if (error) throw error;

  // Registro de auditoría (migración 20261201120000): la cuenta ya no existe, así que va sin
  // actor_id. Si falla, la cuenta ya se eliminó; se informa en los logs.
  const { error: auditError } = await adminClient.from('admin_audit_log').insert({
    actor_id: null,
    actor_label: closingLabel,
    action: 'account.closed',
    target_type: 'account',
    target_id: accountId,
    target_label: closingLabel,
    details: {},
  });
  if (auditError) console.error('admin_audit_log', auditError.message);
  return json({ ok: true });
}
