import { eventStatus, type EventSeries } from '@/domain/events';
import type { ErrorKind } from '@/lib/errors/report';
import { loadSupabase } from '@/lib/supabase/client';

export type AppRole = 'player' | 'organizer' | 'admin' | 'super_admin';
export type AssignableRole = Exclude<AppRole, 'super_admin'>;

export type AdminProfile = {
  id: string;
  displayName: string;
  nickname: string;
  avatarUrl?: string;
  role: AppRole;
  createdAt: string;
  /** Fecha de suspensión; sin valor, la cuenta está activa. */
  suspendedAt?: string;
  /** La cuenta todavía no acepta los términos y la política de privacidad vigentes. */
  consentPending: boolean;
};

export type AdminTournament = {
  id: string;
  name: string;
  format: string;
  status: string;
  isPublic: boolean;
  ownerId: string;
  createdAt: string;
  playerCount: number;
  roundCount: number;
  /** Evento que lo generó; sin valor, es un torneo suelto. */
  eventId?: string;
};

export type AdminEvent = {
  id: string;
  name: string;
  format: string;
  ownerId: string;
  venueId: string;
  /** Terminado también si pasó su última fecha o completó sus torneos. */
  status: EventSeries['status'];
  /** El organizador lo finalizó: ya se pueden borrar sus torneos. */
  closed: boolean;
  visibility: EventSeries['visibility'];
  /** Oculto por administración: es privado y su organizador no lo puede publicar. */
  hidden: boolean;
  imageUrl?: string;
  tournamentCount: number;
};

export type AdminVenue = {
  id: string;
  name: string;
  country: string;
  province: string;
  canton: string;
  ownerId: string;
  isPublic: boolean;
  /** Oculta por administración: su organizador no la puede publicar. */
  hidden: boolean;
  eventCount: number;
};

/** Fallo inesperado que avisó la app; los iguales se cuentan en una sola entrada. */
export type AppError = {
  id: number;
  kind: ErrorKind;
  message: string;
  stack: string;
  route: string;
  /** Commit publicado donde ocurrió por última vez. */
  version: string;
  browser: string;
  occurrences: number;
  lastProfileId?: string;
  firstSeenAt: string;
  lastSeenAt: string;
  resolved: boolean;
};

export type AdminOverview = {
  profiles: AdminProfile[];
  tournaments: AdminTournament[];
  /** Inscripciones activas en todos los torneos (contador de "Jugadores activos"). */
  activePlayerCount: number;
  /** Sin valor si no se pudieron leer: falta la migración 20261231120000. */
  events?: AdminEvent[];
  venues?: AdminVenue[];
  /** Vacío para un admin; sin valor si falta la migración 20270102120000. */
  errors?: AppError[];
};

type Row = Record<string, unknown>;
const rows = (value: unknown): Row[] => (Array.isArray(value) ? (value as Row[]) : []);
const relatedCount = (value: unknown) => Number(rows(value)[0]?.count ?? 0);

async function client() {
  const db = await loadSupabase();
  if (!db) throw new Error('Supabase no está configurado.');
  return db;
}

export async function loadAdminOverview(): Promise<AdminOverview> {
  const db = await client();
  const [
    profilesResponse,
    tournamentsResponse,
    activePlayersResponse,
    eventsResponse,
    venuesResponse,
    errorsResponse,
  ] = await Promise.all([
    db
      .from('profiles')
      .select(
        'id, display_name, nickname, avatar_url, role, created_at, suspended_at, legal_consent_required',
      )
      .order('created_at', { ascending: false }),
    db
      .from('tournaments')
      .select(
        'id, owner_id, name, format, status, is_public, created_at, event_id, players(count), rounds(count)',
      )
      .order('created_at', { ascending: false }),
    db.from('players').select('id', { count: 'exact', head: true }).eq('is_active', true),
    db
      .from('events')
      .select(
        'id, owner_id, venue_id, name, format, status, visibility, hidden_visibility, image_path, ends_on, time_zone, target',
      )
      .order('name'),
    db
      .from('venues')
      .select('id, owner_id, name, country, province, canton, is_public, hidden')
      .order('name'),
    db.from('app_errors').select('*').order('last_seen_at', { ascending: false }).limit(200),
  ]);

  if (profilesResponse.error) throw profilesResponse.error;
  if (tournamentsResponse.error) throw tournamentsResponse.error;
  if (activePlayersResponse.error) throw activePlayersResponse.error;

  const tournaments = rows(tournamentsResponse.data).map((row): AdminTournament => ({
    id: String(row.id),
    ownerId: String(row.owner_id),
    name: String(row.name),
    format: String(row.format),
    status: String(row.status),
    isPublic: Boolean(row.is_public),
    createdAt: String(row.created_at),
    playerCount: relatedCount(row.players),
    roundCount: relatedCount(row.rounds),
    eventId: row.event_id ? String(row.event_id) : undefined,
  }));
  const events = eventsResponse.data?.map((row): AdminEvent => {
    const editions = tournaments.filter((tournament) => tournament.eventId === row.id);
    return {
      id: row.id,
      name: row.name,
      format: row.format,
      ownerId: row.owner_id,
      venueId: row.venue_id,
      status: eventStatus({
        status: row.status as EventSeries['status'],
        endsOn: row.ends_on,
        timeZone: row.time_zone,
        target: row.target,
        completed: editions.filter((tournament) => tournament.status === 'finalizado').length,
      }),
      closed: row.status === 'ended',
      visibility: row.visibility as EventSeries['visibility'],
      hidden: row.hidden_visibility !== null,
      imageUrl: row.image_path
        ? db.storage.from('event-images').getPublicUrl(row.image_path).data.publicUrl
        : undefined,
      tournamentCount: editions.length,
    };
  });

  return {
    profiles: rows(profilesResponse.data).map((row) => ({
      id: String(row.id),
      displayName: String(row.display_name ?? 'Sin nombre'),
      nickname: String(row.nickname ?? ''),
      avatarUrl: row.avatar_url ? String(row.avatar_url) : undefined,
      role:
        row.role === 'super_admin'
          ? 'super_admin'
          : row.role === 'admin'
            ? 'admin'
            : row.role === 'player'
              ? 'player'
              : 'organizer',
      createdAt: String(row.created_at),
      suspendedAt: row.suspended_at ? String(row.suspended_at) : undefined,
      consentPending: Boolean(row.legal_consent_required),
    })),
    activePlayerCount: activePlayersResponse.count ?? 0,
    tournaments,
    events,
    venues: venuesResponse.data?.map((row): AdminVenue => ({
      id: row.id,
      name: row.name,
      country: row.country,
      province: row.province,
      canton: row.canton,
      ownerId: row.owner_id,
      isPublic: row.is_public,
      hidden: row.hidden,
      eventCount: events?.filter((event) => event.venueId === row.id).length ?? 0,
    })),
    errors: errorsResponse.data?.map((row): AppError => ({
      id: row.id,
      kind: row.kind as ErrorKind,
      message: row.message,
      stack: row.stack,
      route: row.route,
      version: row.version,
      browser: row.browser,
      occurrences: row.occurrences,
      lastProfileId: row.last_profile_id ?? undefined,
      firstSeenAt: row.first_seen_at,
      lastSeenAt: row.last_seen_at,
      resolved: row.resolved_at !== null,
    })),
  };
}

export async function updateProfileRole(profileId: string, role: AssignableRole) {
  const { error } = await (
    await client()
  ).rpc('set_profile_role', {
    target_profile_id: profileId,
    next_role: role,
  });
  if (error) throw error;
}

/** Oculta un evento con sus torneos, o le devuelve la visibilidad que tenía. */
export async function setEventHidden(id: string, hidden: boolean) {
  const { error } = await (await client()).rpc('admin_set_event_hidden', { event_id: id, hidden });
  if (error) throw error;
}

export async function setVenueHidden(id: string, hidden: boolean) {
  const { error } = await (await client()).rpc('admin_set_venue_hidden', { venue_id: id, hidden });
  if (error) throw error;
}

/**
 * Quita la imagen de un evento y borra su archivo, que tiene una dirección pública. Devuelve
 * `false` si el evento quedó sin imagen pero el archivo no se pudo borrar.
 */
export async function removeEventImage(id: string) {
  const db = await client();
  const { data: path, error } = await db.rpc('admin_remove_event_image', { event_id: id });
  if (error) throw error;
  const removal = await db.storage.from('event-images').remove([path]);
  return !removal.error && removal.data.length > 0;
}

export async function setErrorResolved(id: number, resolved: boolean) {
  const { data, error } = await (
    await client()
  )
    .from('app_errors')
    .update({ resolved_at: resolved ? new Date().toISOString() : null })
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (data.length === 0) throw new Error('not_updated');
}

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
  | 'event.created'
  | 'event.finished'
  | 'event.deleted'
  | 'event.hidden'
  | 'event.shown'
  | 'event.image_removed'
  | 'venue.created'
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
