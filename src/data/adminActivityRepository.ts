import { type Row, rows, client } from '@/data/adminRepository';

export type AuditAction =
  | 'account.created'
  | 'account.role_chosen'
  | 'account.updated'
  | 'account.role_changed'
  | 'account.deleted'
  | 'account.closed'
  | 'account.suspended'
  | 'account.unsuspended'
  | 'tournament.created'
  | 'tournament.finished'
  | 'tournament.deleted'
  | 'tournament.image_changed'
  | 'event.created'
  | 'event.updated'
  | 'event.finished'
  | 'event.deleted'
  | 'event.hidden'
  | 'event.shown'
  | 'event.image_removed'
  | 'venue.created'
  | 'venue.updated'
  | 'venue.deleted'
  | 'venue.hidden'
  | 'venue.shown';

export type AuditEntry = {
  id: number;
  createdAt: string;
  actorId?: string;
  actorLabel: string;
  action: AuditAction;
  targetType: 'account' | 'tournament' | 'event' | 'venue';
  targetId?: string;
  targetLabel: string;
  details: Record<string, unknown>;
};

/** Registro de acciones administrativas, del más reciente al más antiguo. */
export async function loadAuditLog(
  options: { targetId?: string; action?: AuditAction; limit?: number } = {},
) {
  let query = (await client())
    .from('admin_audit_log')
    .select(
      'id, created_at, actor_id, actor_label, action, target_type, target_id, target_label, details',
    )
    .order('created_at', { ascending: false })
    .limit(options.limit ?? 500);
  if (options.targetId) query = query.eq('target_id', options.targetId);
  // Filtrar en la base: con la actividad de torneos y cuentas, el límite dejaría fuera acciones viejas.
  if (options.action) query = query.eq('action', options.action);
  const { data, error } = await query;
  if (error) throw error;
  return rows(data).map((row): AuditEntry => ({
    id: Number(row.id),
    createdAt: String(row.created_at),
    actorId: row.actor_id ? String(row.actor_id) : undefined,
    actorLabel: String(row.actor_label ?? ''),
    action: String(row.action) as AuditAction,
    targetType: String(row.target_type) as AuditEntry['targetType'],
    targetId: row.target_id ? String(row.target_id) : undefined,
    targetLabel: String(row.target_label ?? ''),
    details:
      row.details && typeof row.details === 'object'
        ? (row.details as Record<string, unknown>)
        : {},
  }));
}

export type AccountRegistration = {
  playerId: string;
  name: string;
  active: boolean;
  tournamentId: string;
  tournamentName: string;
  tournamentStatus: string;
};

/** Inscripciones vinculadas a una cuenta, en cualquier torneo. */
export async function loadAccountRegistrations(profileId: string) {
  const { data, error } = await (
    await client()
  )
    .from('players')
    .select('id, name, is_active, tournament_id, tournaments(name, status)')
    .eq('profile_id', profileId);
  if (error) throw error;
  return rows(data).map((row): AccountRegistration => {
    const tournament = (Array.isArray(row.tournaments) ? row.tournaments[0] : row.tournaments) as
      Row | undefined;
    return {
      playerId: String(row.id),
      name: String(row.name),
      active: Boolean(row.is_active),
      tournamentId: String(row.tournament_id),
      tournamentName: String(tournament?.name ?? ''),
      tournamentStatus: String(tournament?.status ?? ''),
    };
  });
}

export type CountBucket = { label: string; count: number };

export type DayCount = { day: string; count: number };

export type AccessStats = {
  since: string;
  total: number;
  accounts: number;
  failed: number;
  byDay: DayCount[];
  failedByDay: DayCount[];
  byCountry: CountBucket[];
  byBrowser: CountBucket[];
  byDevice: CountBucket[];
};

const buckets = (value: unknown): CountBucket[] =>
  rows(value).map((row) => ({ label: String(row.label ?? ''), count: Number(row.count ?? 0) }));

const dayCounts = (value: unknown): DayCount[] =>
  rows(value).map((row) => ({ day: String(row.day ?? ''), count: Number(row.count ?? 0) }));

/** Accesos agregados de los últimos `daysBack` días. Solo superadministración. */
export async function loadAccessStats(daysBack: number): Promise<AccessStats> {
  const { data, error } = await (await client()).rpc('admin_access_stats', { p_days: daysBack });
  if (error) throw error;
  const stats = (data ?? {}) as Row;
  return {
    since: String(stats.since ?? ''),
    total: Number(stats.total ?? 0),
    accounts: Number(stats.accounts ?? 0),
    failed: Number(stats.failed ?? 0),
    byDay: dayCounts(stats.byDay),
    failedByDay: dayCounts(stats.failedByDay),
    byCountry: buckets(stats.byCountry),
    byBrowser: buckets(stats.byBrowser),
    byDevice: buckets(stats.byDevice),
  };
}

export type FailedLogin = {
  attemptedAt: string;
  accountId?: string;
  emailMasked: string;
  ipMasked?: string;
  country: string;
  city: string;
  browser: string;
  operatingSystem: string;
  deviceType: string;
};

/** Intentos de inicio de sesión fallidos recientes, en general o de una cuenta. */
export async function loadFailedLogins(accountId?: string, limit = 50) {
  const { data, error } = await (
    await client()
  ).rpc('admin_failed_logins', {
    // Sin cuenta, la función usa su valor por defecto (todas).
    p_account: accountId,
    p_limit: limit,
  });
  if (error) throw error;
  return rows(data).map((row): FailedLogin => ({
    attemptedAt: String(row.attempted_at),
    accountId: row.account_id ? String(row.account_id) : undefined,
    emailMasked: String(row.email_masked ?? ''),
    ipMasked: row.ip_masked ? String(row.ip_masked) : undefined,
    country: String(row.country ?? ''),
    city: String(row.city ?? ''),
    browser: String(row.browser ?? ''),
    operatingSystem: String(row.operating_system ?? ''),
    deviceType: String(row.device_type ?? ''),
  }));
}
