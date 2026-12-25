import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';

type AuditEntry = {
  action:
    | 'account.updated'
    | 'account.role_changed'
    | 'account.deleted'
    | 'account.suspended'
    | 'account.unsuspended';
  targetId: string;
  targetLabel: string;
  details?: Record<string, unknown>;
};

/** Superadministrador ya comprobado y lo que necesita cada acción sobre otra cuenta. */
export type AdminSession = {
  adminClient: SupabaseClient;
  callerId: string;
  callerLabel: string;
  audit: (entry: AuditEntry) => Promise<void>;
};

/** Comprueba en la base que quien llama es superadministrador; si no, corta la petición. */
export async function requireSuperAdmin(
  adminClient: SupabaseClient,
  callerId: string,
): Promise<AdminSession> {
  const { data: callerProfile, error: profileError } = await adminClient
    .from('profiles')
    .select('role, display_name, nickname')
    .eq('id', callerId)
    .single();
  if (profileError || callerProfile.role !== 'super_admin')
    throw new Error('Solo un super administrador puede gestionar cuentas');
  const callerLabel = callerProfile.nickname || callerProfile.display_name || '';

  // Registro de auditoría: si falla, la acción ya se hizo; se informa en los logs.
  const audit = async (entry: AuditEntry) => {
    const { error } = await adminClient.from('admin_audit_log').insert({
      actor_id: callerId,
      actor_label: callerLabel,
      action: entry.action,
      target_type: 'account',
      target_id: entry.targetId,
      target_label: entry.targetLabel,
      details: entry.details ?? {},
    });
    if (error) console.error('admin_audit_log', error.message);
  };

  return { adminClient, callerId, callerLabel, audit };
}

/** Cuenta sobre la que se actúa; otro superadministrador solo se cambia desde la base. */
export async function loadTarget({ adminClient, callerId }: AdminSession, targetId: string) {
  if (!targetId) throw new Error('Cuenta inválida');
  if (targetId === callerId)
    throw new Error('No puedes modificar tu propia cuenta desde este panel');
  const { data, error } = await adminClient
    .from('profiles')
    .select('role, display_name, nickname, suspended_at')
    .eq('id', targetId)
    .single();
  if (error || !data) throw new Error('Cuenta no encontrada');
  if (data.role === 'super_admin')
    throw new Error('Otro superadministrador solo se puede modificar desde la base de datos');
  return { ...data, label: data.nickname || data.display_name || '' };
}
