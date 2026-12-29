import { NEW_TIE_BREAKERS } from '@/domain/tieBreakers';
import type { Tournament } from '@/domain/types';
import { WIN_METHODS } from '@/domain/winMethods';

export type EventDraft = Required<
  Pick<
    Tournament,
    | 'name'
    | 'information'
    | 'format'
    | 'plannedRounds'
    | 'maxPlayers'
    | 'maxTables'
    | 'tracksKills'
    | 'tracksFirstBlood'
    | 'tracksWinMethod'
    | 'winMethods'
    | 'maxBracket'
    | 'ruleTags'
    | 'tieBreakers'
  >
> & {
  id?: string;
  venueId?: string | null;
  venuePublic?: boolean;
  naming?: 'date' | 'number' | 'name';
  /** Idioma en que se nombran sus torneos; sin valor, español. */
  language?: 'es' | 'en';
  venue: string;
  district?: string;
  phone?: string;
  website?: string;
  country?: string;
  province: string;
  canton: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  price: string;
  /** Enlace de Magic Companion, para los torneos que no tengan uno propio. */
  companionUrl?: string;
  visibility: 'public' | 'unlisted' | 'private';
  status: 'active' | 'paused' | 'ended';
  startsOn: string;
  startTime: string;
  timeZone: string;
  frequency: 'weekly' | 'biweekly' | 'monthly';
  weekdays: number[];
  endsOn: string | null;
  target: number | null;
};
export type EventSeries = EventDraft & {
  id: string;
  exceptions: { date: string; status: 'cancelled' | 'missed'; players: number }[];
  completed: number;
  activeDates: string[];
  activeTimes?: Record<string, string>;
  completedDates?: string[];
  /** Ruta en Storage. Solo la imagen lista para mostrar llega a la interfaz en `imageUrl`. */
  imagePath?: string | null;
  imageUrl?: string;
};
export type EventDetail = EventSeries & { tournaments: Tournament[]; canManage: boolean };

export function eventTime(event: EventSeries, date: string) {
  return event.activeTimes?.[date] ?? event.startTime;
}

// El calendario usa días civiles de la sede. UTC solo sirve para hacer aritmética
// de fechas sin depender del huso horario del visitante ni del horario de verano.
const dayMs = 86400000;
export function localDate(timeZone: string, now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function newEventDraft(): EventDraft {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Costa_Rica';
  const startsOn = localDate(timeZone);
  return {
    name: '',
    information: '',
    format: 'Commander',
    plannedRounds: 3,
    maxPlayers: 32,
    maxTables: 8,
    tracksKills: false,
    tracksFirstBlood: false,
    tracksWinMethod: false,
    winMethods: [...WIN_METHODS],
    maxBracket: null,
    ruleTags: [],
    tieBreakers: [...NEW_TIE_BREAKERS],
    venueId: '',
    venuePublic: false,
    naming: 'date',
    venue: '',
    district: '',
    phone: '',
    website: '',
    country: '',
    province: '',
    canton: '',
    address: '',
    latitude: null,
    longitude: null,
    price: '',
    companionUrl: '',
    visibility: 'public',
    status: 'active',
    startsOn,
    startTime: '14:00',
    timeZone,
    frequency: 'weekly',
    weekdays: [new Date(startsOn).getUTCDay()],
    endsOn: null,
    target: null,
  };
}

/** Omite los datos derivados y las jornadas cuando se edita una serie completa. */
export function eventDraftFields(draft: EventDraft): EventDraft {
  return Object.fromEntries(
    ['id', 'language', ...Object.keys(newEventDraft())].map((key) => [
      key,
      draft[key as keyof EventDraft],
    ]),
  ) as EventDraft;
}

/**
 * Mismo formato que generate_today en la base: el nombre se guarda en el idioma del evento.
 * La fecha ya es el día civil en la sede. No se convierte al huso del dispositivo.
 */
export function editionName(
  event: Pick<EventDraft, 'name' | 'naming' | 'target' | 'language'>,
  date: string,
  number: number,
) {
  if (event.naming === 'name') return event.name;
  const [label, of] = event.language === 'en' ? ['Matchday ', ' of '] : ['Fecha ', ' de '];
  const total = event.target && number <= event.target ? of + event.target : '';
  const suffix =
    event.naming === 'number' ? label + number + total : date.split('-').reverse().join('/');
  return event.name + ' · ' + suffix;
}

export function isEventDate(event: EventDraft, date: string) {
  if (date < event.startsOn || (event.endsOn && date > event.endsOn)) return false;
  if (event.frequency === 'monthly') return event.startsOn.slice(8) === date.slice(8);
  if (!event.weekdays.includes(new Date(date).getUTCDay())) return false;
  if (event.frequency === 'weekly') return true;
  const first = new Date(event.startsOn);
  const fromMonday = (first.getUTCDay() + 6) % 7;
  const days = (Date.parse(date) - first.getTime()) / dayMs + fromMonday;
  return Math.floor(days / 7) % 2 === 0;
}

export function eventStatus(
  event: Pick<EventSeries, 'status' | 'endsOn' | 'timeZone' | 'target' | 'completed'>,
  today = localDate(event.timeZone),
): EventDraft['status'] {
  if ((event.endsOn && today > event.endsOn) || (event.target && event.completed >= event.target))
    return 'ended';
  return event.status;
}

/** Incluye las ediciones ya generadas aunque se cambie la plantilla o se pause la serie.
 * Un cupo reservado por una edición activa se recupera si termina sin jugarse. */
export function upcomingDates(
  event: EventSeries,
  count = 6,
  from?: string,
  now = new Date(),
): string[] {
  const today = localDate(event.timeZone, now);
  const since = from && from > today ? from : today;
  const dates = event.activeDates.filter((d) => d >= since);
  let remaining =
    event.target === null ? Infinity : event.target - event.completed - event.activeDates.length;
  if (
    eventStatus(event, today) === 'active' &&
    remaining > 0 &&
    (event.frequency === 'monthly' || event.weekdays.length)
  ) {
    const blocked = new Set([
      ...event.exceptions.map((e) => e.date),
      ...event.activeDates,
      ...(event.completedDates ?? []),
    ]);
    const start = event.target === null ? since : today;
    let time = Date.parse(event.startsOn > start ? event.startsOn : start);
    // Cada frecuencia ofrece al menos una fecha por cada 62 días (incluido el día 31).
    const last = Math.min(
      Date.parse('9999-12-31'),
      time + 62 * (count + blocked.size + (event.target ?? 0) + 1) * dayMs,
    );
    for (let added = 0; added < count && remaining > 0 && time <= last; time += dayMs) {
      const date = new Date(time).toISOString().slice(0, 10);
      if (event.endsOn && date > event.endsOn) break;
      if (blocked.has(date) || !isEventDate(event, date)) continue;
      remaining--;
      if (date >= since) {
        dates.push(date);
        added++;
      }
    }
  }
  return dates.sort().slice(0, count);
}

/** Una jornada empieza cuando sale su primera ronda del borrador. */
export const hasStarted = (edition: Tournament) =>
  edition.rounds.some((round) => round.status !== 'borrador' || round.startedAt);

/** Días que faltan para una fecha, contados en la sede del evento. */
export const daysUntil = (event: EventSeries, date: string, now = new Date()) =>
  (Date.parse(date) - Date.parse(localDate(event.timeZone, now))) / dayMs;

/** Próximas fechas de varios eventos en orden. Diez por evento cubren al menos una semana. */
export function eventAgenda(events: EventSeries[], now = new Date()) {
  return events
    .flatMap((event) =>
      upcomingDates(event, 10, undefined, now).map((date) => ({
        event,
        date,
        time: eventTime(event, date),
      })),
    )
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}

export type SeasonDate = {
  date: string;
  state: 'played' | 'active' | 'next' | 'upcoming' | 'cancelled' | 'missed';
  number?: number;
  tournament?: Tournament;
};

/**
 * Todas las fechas de un evento en orden: jugadas, retiradas, abiertas y próximas. Con un total de
 * torneos se ven las que faltan (hasta 12); sin total, las 4 siguientes. El número de una fecha
 * futura es el que recibirá si se juegan todas las anteriores. `count` pide otra cantidad de próximas.
 */
export function seasonPath(
  event: EventDetail,
  now = new Date(),
  count = event.target ? 12 : 4,
): SeasonDate[] {
  const editions = event.tournaments.filter((t) => t.eventDate);
  let number = editions.reduce((max, t) => Math.max(max, t.eventNumber ?? 0), 0) || editions.length;
  const known: SeasonDate[] = [
    ...event.exceptions.map(({ date, status }) => ({ date, state: status })),
    ...editions.map((tournament) => ({
      date: tournament.eventDate!,
      state: tournament.status === 'finalizado' ? ('played' as const) : ('active' as const),
      number: tournament.eventNumber,
      tournament,
    })),
  ];
  const open = new Set([
    ...event.activeDates,
    ...editions.filter((t) => t.status !== 'finalizado').map((t) => t.eventDate!),
  ]);
  const ahead = upcomingDates(event, count + open.size, undefined, now)
    .filter((date) => !open.has(date))
    .slice(0, count)
    .map((date, index): SeasonDate => ({
      date,
      state: index === 0 && !open.size ? 'next' : 'upcoming',
      number: ++number,
    }));
  return [...known, ...ahead].sort((a, b) => a.date.localeCompare(b.date));
}
