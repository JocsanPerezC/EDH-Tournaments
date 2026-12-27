import { imageUrl } from '@/data/imageStorage';
import { eventStatus, type EventSeries } from '@/domain/events';
import { cleanRuleTags, isBracket } from '@/domain/tournamentRules';
import type { Venue } from '@/domain/venues';
import type { ErrorKind } from '@/lib/errors/report';
import type { Feedback, FeedbackKind } from '@/data/feedbackRepository';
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

/** Lo que muestra la ficha del evento, además de lo que usa la tabla. */
type EventFacts = Pick<
  EventSeries,
  | 'information'
  | 'price'
  | 'startsOn'
  | 'startTime'
  | 'timeZone'
  | 'frequency'
  | 'weekdays'
  | 'endsOn'
  | 'target'
  | 'plannedRounds'
  | 'maxPlayers'
  | 'tracksKills'
  | 'tracksFirstBlood'
  | 'tracksWinMethod'
  | 'maxBracket'
  | 'ruleTags'
>;

export type AdminEvent = EventFacts & {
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

export type AdminVenue = Venue & {
  country: string;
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
  /** Vacío para un admin; sin valor si falta la migración 20270112120000. */
  feedback?: Feedback[];
};

export type Row = Record<string, unknown>;

export const rows = (value: unknown): Row[] => (Array.isArray(value) ? (value as Row[]) : []);

const relatedCount = (value: unknown) => Number(rows(value)[0]?.count ?? 0);

export async function client() {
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
    feedbackResponse,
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
        // Con `*` sigue funcionando aunque falte la columna `listed`.
        '*, players(count), rounds(count)',
      )
      .order('created_at', { ascending: false }),
    db.from('players').select('id', { count: 'exact', head: true }).eq('is_active', true),
    db
      .from('events')
      .select(
        'id, owner_id, venue_id, name, format, status, visibility, hidden_visibility, image_path, ends_on, time_zone, target, information, price, starts_on, start_time, frequency, weekdays, planned_rounds, max_players, tracks_kills, tracks_first_blood, tracks_win_method, max_bracket, rule_tags',
      )
      .order('name'),
    db.from('venues').select('*').order('name'),
    db.from('app_errors').select('*').order('last_seen_at', { ascending: false }).limit(200),
    db.from('feedback').select('*').order('created_at', { ascending: false }).limit(500),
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
    // Una jornada se ve según su evento; un torneo suelto, según si está en Explorar.
    isPublic: Boolean(row.event_id ? row.is_public : (row.listed ?? row.is_public)),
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
      imageUrl: imageUrl(db, 'event-images', row.image_path),
      tournamentCount: editions.length,
      information: row.information,
      price: row.price,
      startsOn: row.starts_on,
      startTime: row.start_time.slice(0, 5),
      timeZone: row.time_zone,
      frequency: row.frequency as EventSeries['frequency'],
      weekdays: row.weekdays,
      endsOn: row.ends_on,
      target: row.target,
      plannedRounds: row.planned_rounds,
      maxPlayers: row.max_players,
      tracksKills: row.tracks_kills,
      tracksFirstBlood: row.tracks_first_blood,
      tracksWinMethod: row.tracks_win_method,
      maxBracket: isBracket(row.max_bracket) ? row.max_bracket : null,
      ruleTags: cleanRuleTags(row.rule_tags),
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
      district: row.district,
      address: row.address,
      phone: row.phone,
      website: row.website,
      latitude: row.latitude,
      longitude: row.longitude,
      imageUrl: imageUrl(db, 'venue-images', row.image_path),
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
    feedback: feedbackResponse.data?.map((row): Feedback => ({
      id: row.id,
      kind: row.kind as FeedbackKind,
      message: row.message,
      name: row.name ?? undefined,
      email: row.email ?? undefined,
      profileId: row.profile_id ?? undefined,
      createdAt: row.created_at,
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

/** Corrige los textos de un evento de cualquier organizador. Solo superadministración. */
export async function updateEventTexts(
  id: string,
  texts: Pick<AdminEvent, 'name' | 'information' | 'price'>,
) {
  const { error } = await (await client()).rpc('admin_update_event', { event_id: id, ...texts });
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
