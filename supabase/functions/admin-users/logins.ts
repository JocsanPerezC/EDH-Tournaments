import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { approximateLocation, clientIp, userAgentDetails } from './device.ts';
import { json, text } from './http.ts';
import { maskEmail, sha256 } from './privacy.ts';

// Límites del registro de intentos fallidos por hora. El de IP es alto a propósito: muchas
// personas pueden compartir la misma red (un Wi-Fi público comparte IP). Pasado el límite
// el intento no se registra; el inicio de sesión nunca se bloquea por esto.
const FAILED_PER_EMAIL_PER_HOUR = 10;
const FAILED_PER_IP_PER_HOUR = 100;
const FAILED_RETENTION_DAYS = 90;

/**
 * Sin sesión: la pantalla de login avisa de un intento fallido. Siempre responde igual, exista o
 * no la cuenta, para no revelar qué correos están registrados.
 */
export async function logLoginFailure(
  adminClient: SupabaseClient,
  request: Request,
  body: Record<string, unknown>,
) {
  const email = text(body.email).toLowerCase();
  if (!email.includes('@') || email.length > 320) return json({ ok: true });
  const ip = clientIp(request.headers);
  const emailHash = await sha256(email);
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const [byEmail, byIp] = await Promise.all([
    adminClient
      .from('failed_login_attempts')
      .select('id', { count: 'exact', head: true })
      .eq('email_hash', emailHash)
      .gte('attempted_at', hourAgo),
    ip
      ? adminClient
          .from('failed_login_attempts')
          .select('id', { count: 'exact', head: true })
          .eq('ip_address', ip)
          .gte('attempted_at', hourAgo)
      : Promise.resolve({ count: 0, error: null }),
  ]);
  if (byEmail.error) throw byEmail.error;
  if (byIp.error) throw byIp.error;
  if ((byEmail.count ?? 0) >= FAILED_PER_EMAIL_PER_HOUR) return json({ ok: true });
  if ((byIp.count ?? 0) >= FAILED_PER_IP_PER_HOUR) return json({ ok: true });

  const [{ data: accountId }, location] = await Promise.all([
    adminClient.rpc('account_id_for_email', { candidate_email: email }),
    approximateLocation(ip),
  ]);
  const device = userAgentDetails(request.headers.get('user-agent'));
  const { error } = await adminClient.from('failed_login_attempts').insert({
    account_id: accountId ?? null,
    email_hash: emailHash,
    email_masked: maskEmail(email),
    ip_address: ip,
    country: location.country,
    city: location.city,
    browser: device.browser,
    operating_system: device.operatingSystem,
    device_type: device.deviceType,
  });
  if (error) throw error;
  await adminClient
    .from('failed_login_attempts')
    .delete()
    .lt(
      'attempted_at',
      new Date(Date.now() - FAILED_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString(),
    );
  return json({ ok: true });
}

/** Anota el acceso de la cuenta que acaba de entrar. */
export async function logLogin(adminClient: SupabaseClient, request: Request, accountId: string) {
  const ip = clientIp(request.headers);
  const [location, device] = await Promise.all([
    approximateLocation(ip),
    Promise.resolve(userAgentDetails(request.headers.get('user-agent'))),
  ]);
  const { error } = await adminClient.from('login_accesses').insert({
    account_id: accountId,
    ip_address: ip,
    country: location.country,
    city: location.city,
    browser: device.browser,
    operating_system: device.operatingSystem,
    device_type: device.deviceType,
  });
  if (error) throw error;
  return json({ ok: true });
}
