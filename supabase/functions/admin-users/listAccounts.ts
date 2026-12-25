import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  loginAccessColumns,
  serializeLoginAccess,
  type LoginAccess,
  type LoginAccessRow,
} from './device.ts';
import { json } from './http.ts';

/** Todas las cuentas con su perfil y su último acceso. */
export async function listAccounts(adminClient: SupabaseClient) {
  const { data, error } = await adminClient.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw error;
  const ids = data.users.map((user) => user.id);
  const { data: profiles, error: profilesError } = await adminClient
    .from('profiles')
    .select('id, display_name, nickname, avatar_url, role, created_at, suspended_at')
    .in('id', ids);
  if (profilesError) throw profilesError;
  const { data: accessRows, error: accessError } = ids.length
    ? await adminClient
        .from('latest_login_accesses')
        .select(loginAccessColumns)
        .in('account_id', ids)
    : { data: [], error: null };
  if (accessError) throw accessError;
  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
  const latestAccessByAccount = new Map<string, LoginAccess>();
  for (const access of (accessRows ?? []) as LoginAccessRow[]) {
    if (!latestAccessByAccount.has(access.account_id))
      latestAccessByAccount.set(access.account_id, serializeLoginAccess(access));
  }
  return json({
    users: data.users.map((user) => {
      const profile = profileById.get(user.id);
      return {
        id: user.id,
        email: user.email ?? '',
        displayName: profile?.display_name ?? '',
        nickname: profile?.nickname ?? '',
        avatarUrl: profile?.avatar_url ?? null,
        role: profile?.role ?? 'organizer',
        createdAt: profile?.created_at ?? user.created_at,
        suspendedAt: profile?.suspended_at ?? null,
        lastAccess: latestAccessByAccount.get(user.id) ?? null,
      };
    }),
  });
}

/** Accesos de una cuenta, del más reciente al más antiguo. */
export async function accountHistory(adminClient: SupabaseClient, id: string) {
  if (!id) throw new Error('Cuenta inválida');
  const { data, error } = await adminClient
    .from('login_accesses')
    .select(loginAccessColumns)
    .eq('account_id', id)
    .order('accessed_at', { ascending: false });
  if (error) throw error;
  return json({ accesses: ((data ?? []) as LoginAccessRow[]).map(serializeLoginAccess) });
}
