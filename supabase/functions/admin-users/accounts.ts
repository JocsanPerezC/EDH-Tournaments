import { readAvatar, saveAvatar } from './avatar.ts';
import { json, text } from './http.ts';
import { maskEmail } from './privacy.ts';
import { loadTarget, type AdminSession } from './session.ts';
import { removeAvatarFiles, removeOwnedImages } from './storage.ts';

type AssignableRole = 'player' | 'organizer' | 'admin';

const validRole = (value: unknown): value is AssignableRole =>
  value === 'player' || value === 'organizer' || value === 'admin';

/** Campos del formulario de la cuenta. */
function accountFields(body: Record<string, unknown>) {
  const displayName = text(body.displayName);
  const email = text(body.email);
  const password = text(body.password);
  const role = body.role;
  return { displayName, email, password, role };
}

export async function createAccount(
  { adminClient, callerId, callerLabel }: AdminSession,
  body: Record<string, unknown>,
) {
  const { displayName, email, password, role } = accountFields(body);
  if (!displayName || !email || password.length < 8 || !validRole(role))
    throw new Error(
      'Nombre, correo, contraseña de al menos 8 caracteres y rol válido son obligatorios',
    );
  const { data, error } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: displayName },
  });
  if (error || !data.user) throw error ?? new Error('No se pudo crear la cuenta');
  const { error: updateError } = await adminClient
    .from('profiles')
    // role_locked: el rol lo eligió el superadministrador. Sin esto, la cuenta nueva debía
    // "completar el perfil" al entrar y podía cambiarse el rol (un admin quedaba degradado).
    .update({ display_name: displayName, role, role_locked: true })
    .eq('id', data.user.id);
  if (updateError) throw updateError;
  // El trigger de la migración 20261201120000 registra 'account.created' como si la cuenta
  // se hubiera creado sola: aquí la creó un superadministrador.
  const { error: auditError } = await adminClient
    .from('admin_audit_log')
    .update({
      actor_id: callerId,
      actor_label: callerLabel,
      target_label: displayName,
      details: { provider: 'email', byAdmin: true, role },
    })
    .eq('action', 'account.created')
    .eq('target_id', data.user.id);
  if (auditError) console.error('admin_audit_log', auditError.message);
  return json({ ok: true });
}

export async function updateAccount(
  session: AdminSession,
  id: string,
  body: Record<string, unknown>,
) {
  const { adminClient, audit } = session;
  const { displayName, email, password, role } = accountFields(body);
  if (!id || !displayName || !email || !validRole(role))
    throw new Error('Datos de cuenta inválidos');
  const target = await loadTarget(session, id);
  const { data: authTarget } = await adminClient.auth.admin.getUserById(id);
  if (password && password.length < 8)
    throw new Error('La contraseña debe tener al menos 8 caracteres');

  // Apodo: mismas reglas que el perfil (2 a 24 caracteres, único sin distinguir mayúsculas).
  const nickname = text(body.nickname).replace(/\s+/g, ' ');
  if (nickname.length < 2 || nickname.length > 24)
    throw new Error('El apodo debe tener entre 2 y 24 caracteres');
  const { count: nicknameTaken, error: nicknameError } = await adminClient
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    // ilike sin comodines: se escapan \, % y _ para comparar el texto tal cual.
    .ilike(
      'nickname',
      nickname.replace(/[\\%_]/g, (match) => `\\${match}`),
    )
    .neq('id', id);
  if (nicknameError) throw nicknameError;
  if ((nicknameTaken ?? 0) > 0) throw new Error('Ese apodo ya está en uso. Prueba con otro.');

  // Foto: se valida antes de tocar nada; luego se sube o se borra en la carpeta de la cuenta.
  const avatar = readAvatar(body);
  const avatarUrl = await saveAvatar(adminClient, id, avatar, body.removeAvatar === true);

  const attributes: {
    email: string;
    password?: string;
    user_metadata: { display_name: string; avatar_url?: string | null };
  } = { email, user_metadata: { display_name: displayName } };
  if (password) attributes.password = password;
  if (avatarUrl !== undefined) attributes.user_metadata.avatar_url = avatarUrl;
  const { error } = await adminClient.auth.admin.updateUserById(id, attributes);
  if (error) throw error;
  const { error: updateError } = await adminClient
    .from('profiles')
    .update({
      display_name: displayName,
      nickname,
      role,
      ...(avatarUrl !== undefined ? { avatar_url: avatarUrl } : {}),
    })
    .eq('id', id);
  if (updateError?.code === '23505') throw new Error('Ese apodo ya está en uso. Prueba con otro.');
  if (updateError) throw updateError;

  // Solo se registra qué cambió, nunca la contraseña ni el contenido de la foto.
  const changed = [
    displayName !== (target.display_name ?? '') && 'displayName',
    nickname !== (target.nickname ?? '') && 'nickname',
    email.toLowerCase() !== (authTarget?.user?.email ?? '').toLowerCase() && 'email',
    Boolean(password) && 'password',
    avatarUrl !== undefined && 'avatar',
  ].filter(Boolean);
  const targetLabel = nickname || displayName;
  if (changed.length)
    await audit({
      action: 'account.updated',
      targetId: id,
      targetLabel,
      details: { fields: changed },
    });
  if (role !== target.role)
    await audit({
      action: 'account.role_changed',
      targetId: id,
      targetLabel,
      details: { from: target.role, to: role },
    });
  return json({ ok: true });
}

/** Suspende la cuenta o le devuelve el acceso. */
export async function setSuspended(
  session: AdminSession,
  id: string,
  suspend: boolean,
  body: Record<string, unknown>,
) {
  const { adminClient, audit } = session;
  const target = await loadTarget(session, id);
  const reason = text(body.reason).slice(0, 200);
  // Supabase Auth bloquea el inicio de sesión y la renovación de la sesión mientras dure.
  const { error } = await adminClient.auth.admin.updateUserById(id, {
    ban_duration: suspend ? '876000h' : 'none',
  });
  if (error) throw error;
  const { error: updateError } = await adminClient
    .from('profiles')
    .update({
      suspended_at: suspend ? new Date().toISOString() : null,
      suspended_reason: suspend ? reason || null : null,
    })
    .eq('id', id);
  if (updateError) throw updateError;
  await audit({
    action: suspend ? 'account.suspended' : 'account.unsuspended',
    targetId: id,
    targetLabel: target.label,
    details: suspend && reason ? { reason } : {},
  });
  return json({ ok: true });
}

export async function deleteAccount(session: AdminSession, id: string) {
  const { adminClient, audit } = session;
  const target = await loadTarget(session, id);
  const { data: authTarget } = await adminClient.auth.admin.getUserById(id);

  // Las fotos viven en Storage, fuera de la base: se borran antes para no dejarlas huérfanas.
  await removeAvatarFiles(adminClient, id);
  await removeOwnedImages(adminClient, id);

  const { error } = await adminClient.auth.admin.deleteUser(id);
  if (error) throw error;
  await audit({
    action: 'account.deleted',
    targetId: id,
    targetLabel: target.label,
    details: { role: target.role, email: maskEmail(authTarget?.user?.email ?? '') },
  });
  return json({ ok: true });
}
