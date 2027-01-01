import { maxVenuesPerOrganizer } from '@/domain/tournamentLimits';
import {
  editionName,
  eventStatus,
  localDate,
  upcomingDates,
  type EventDraft,
  type EventSeries,
} from '@/domain/events';
import { uid, type Tournament } from '@/domain/types';
import { LEGACY_COUNTRY } from '@/domain/countries';
import { eventLocation, newVenueDraft, type Venue, type VenueDraft } from '@/domain/venues';

const key = 'torneos-tcg.events.v1';
const store = (events: EventSeries[]) => localStorage.setItem(key, JSON.stringify(events));
const venuesKey = 'torneos-tcg.venues.v1';
const storeVenues = (venues: Venue[]) => localStorage.setItem(venuesKey, JSON.stringify(venues));

// Las series locales anteriores guardaban la dirección dentro de cada evento.
// Se enlazan una sola vez al abrir el calendario o el directorio de sedes.
function readCalendar() {
  const entries: EventSeries[] = JSON.parse(localStorage.getItem(key) ?? '[]');
  const venues: Venue[] = JSON.parse(localStorage.getItem(venuesKey) ?? '[]');
  let migrated = false;
  for (const event of entries) {
    if (event.venueId || !event.venue) continue;
    const { venue: name, province, canton, address, latitude, longitude } = event;
    const location = { name, province, canton, address, latitude, longitude };
    let match = venues.find(
      (v) =>
        (Object.keys(location) as (keyof typeof location)[]).every((k) => v[k] === location[k]) &&
        !v.isPublic &&
        !v.phone &&
        !v.website &&
        !v.district,
    );
    if (!match) {
      match = { ...newVenueDraft(), country: LEGACY_COUNTRY, ...location, id: uid() };
      venues.push(match);
    }
    event.venueId = match.id;
    migrated = true;
  }
  if (migrated) {
    storeVenues(venues);
    store(entries);
  }
  return { entries, venues };
}

export function demoVenues() {
  return readCalendar().venues;
}

export function saveDemoVenue(draft: VenueDraft, id?: string) {
  const venues = demoVenues();
  if (id && !venues.some((v) => v.id === id)) throw new Error('venue_missing');
  if (!id && venues.length >= maxVenuesPerOrganizer) throw new Error('venue_limit');
  // La foto se guarda aparte: cambiar los demás datos no la quita.
  const saved = { ...venues.find((v) => v.id === id), ...draft, id: id ?? uid() };
  storeVenues([...venues.filter((v) => v.id !== id), saved]);
  return saved;
}

export function setDemoVenueImage(id: string, imageUrl: string | undefined) {
  storeVenues(demoVenues().map((venue) => (venue.id === id ? { ...venue, imageUrl } : venue)));
}

export function deleteDemoVenue(id: string, tournaments: Tournament[] = []) {
  const { entries, venues } = readCalendar();
  if (
    entries.some((e) => e.venueId === id) ||
    tournaments.some((t) => !t.eventId && t.venueId === id)
  )
    throw new Error('venue_in_use');
  storeVenues(venues.filter((v) => v.id !== id));
}

export function demoEvents(tournaments: Tournament[]): EventSeries[] {
  const { entries, venues } = readCalendar();
  return entries.map((event) => {
    const venue = venues.find((v) => v.id === event.venueId);
    const editions = tournaments.filter((t) => t.eventId === event.id && t.eventDate);
    const completedDates = editions
      .filter((t) => t.status === 'finalizado')
      .map((t) => t.eventDate!);
    const active = editions.filter((t) => t.status === 'activo');
    return {
      ...event,
      ...(venue && eventLocation({ ...venue, isPublic: venue.isPublic ?? false })),
      completed: completedDates.length,
      completedDates,
      activeDates: active.map((t) => t.eventDate!),
      activeTimes: Object.fromEntries(
        active.map((t) => [
          t.eventDate!,
          t.eventStartsAt
            ? new Date(t.eventStartsAt).toLocaleTimeString('sv-SE', {
                timeZone: event.timeZone,
                hour: '2-digit',
                minute: '2-digit',
              })
            : event.startTime,
        ]),
      ),
    };
  });
}

export function saveDemoEvent(draft: EventDraft, tournaments: Tournament[]) {
  const events = demoEvents(tournaments);
  if (draft.venueId && !demoVenues().some((v) => v.id === draft.venueId))
    throw new Error('event_venue');
  const current = events.find((e) => e.id === draft.id);
  const id = draft.id ?? uid();
  const updated = events.filter((e) => e.id !== id);
  updated.push({ completed: 0, activeDates: [], exceptions: [], ...current, ...draft, id });
  if (updated.filter((e) => eventStatus(e) === 'active').length > 10)
    throw new Error('event_limit');
  store(updated);
  return id;
}

export function cancelDemoDate(id: string, date: string, tournaments: Tournament[]) {
  const events = demoEvents(tournaments);
  const event = events.find((e) => e.id === id);
  const tournament = tournaments.find((t) => t.eventId === id && t.eventDate === date);
  if (
    !event ||
    tournament?.rounds.some((r) => r.status !== 'borrador' || r.startedAt) ||
    event.exceptions.some((e) => e.date === date)
  )
    throw new Error('event_date');
  event.exceptions.push({ date, status: 'cancelled', players: tournament?.players.length ?? 0 });
  store(events);
}

/** La demo guarda la imagen dentro del evento. Falla si se llena el almacenamiento. */
export function setDemoEventImage(id: string, imageUrl: string | undefined) {
  const { entries } = readCalendar();
  store(entries.map((event) => (event.id === id ? { ...event, imageUrl } : event)));
}

/** Sus jornadas se retiran en la siguiente sincronización. */
export function deleteDemoEvent(id: string, tournaments: Tournament[]) {
  const events = demoEvents(tournaments);
  if (events.find((e) => e.id === id)?.status !== 'ended') throw new Error('event_not_ended');
  store(events.filter((e) => e.id !== id));
}

export function removeDemoEdition(edition: Tournament, tournaments: Tournament[]) {
  const events = demoEvents(tournaments);
  const event = events.find((e) => e.id === edition.eventId);
  if (!event || event.status !== 'ended' || !edition.eventDate) return false;
  event.exceptions.push({ date: edition.eventDate, status: 'cancelled', players: 0 });
  store(events);
  return true;
}

// En demo no hay proceso en segundo plano. El navegador evalúa las fechas
// al abrir la aplicación y al guardar o actualizar el calendario.
function scheduledTime(event: EventSeries, date: string) {
  const civil = Date.parse(date + 'T' + event.startTime.slice(0, 5) + ':00Z');
  const zone = new Intl.DateTimeFormat('sv-SE', {
    timeZone: event.timeZone,
    dateStyle: 'short',
    timeStyle: 'short',
  });
  let time = civil;
  for (let i = 0; i < 2; i++)
    time += civil - Date.parse(zone.format(time).replace(' ', 'T') + ':00Z');
  return new Date(time).toISOString();
}
function buildEdition(
  event: EventSeries,
  date: string,
  now: Date,
  eventNumber: number,
): Tournament {
  const {
    id,
    format,
    information,
    plannedRounds,
    maxPlayers,
    maxTables,
    tracksKills,
    tracksFirstBlood,
    tracksWinMethod,
    winMethods,
    maxBracket,
    ruleTags,
    tieBreakers,
  } = event;
  return {
    id: uid(),
    eventId: id,
    eventNumber,
    eventDate: date,
    eventStartsAt: scheduledTime(event, date),
    ownerId: 'local-organizer',
    name: editionName(event, date, eventNumber),
    format,
    information,
    plannedRounds,
    maxPlayers,
    maxTables,
    tracksKills,
    tracksFirstBlood,
    tracksWinMethod,
    winMethods,
    maxBracket,
    ruleTags,
    tieBreakers,
    isPublic: event.visibility === 'public',
    publicSlug: uid().replaceAll('-', ''),
    status: 'activo',
    players: [],
    rounds: [],
    createdAt: now.toISOString(),
  };
}
export function syncDemoEvents(tournaments: Tournament[], now = new Date()) {
  const events = demoEvents(tournaments);
  if (!events.length && !tournaments.some((t) => t.eventId)) return tournaments;
  const next: Tournament[] = [];
  for (const tournament of tournaments) {
    const event = events.find((e) => e.id === tournament.eventId);
    if (tournament.eventId && !event) continue; // Su evento se eliminó.
    if (!event || !tournament.eventDate) {
      next.push(tournament);
      continue;
    }
    const date = tournament.eventDate;
    if (event.exceptions.some((e) => e.date === date)) continue;
    if (
      tournament.eventStartsAt &&
      now.getTime() - Date.parse(tournament.eventStartsAt) >= 86400000 &&
      tournament.rounds.every((r) => r.status === 'borrador' && !r.startedAt)
    ) {
      event.exceptions.push({ date, status: 'missed', players: tournament.players.length });
      continue;
    }
    next.push({ ...tournament, isPublic: event.visibility === 'public' });
  }
  for (const event of events) {
    event.activeDates = event.activeDates.filter(
      (d) => !event.exceptions.some((e) => e.date === d),
    );
    const today = localDate(event.timeZone, now);
    if (!event.activeDates.includes(today) && upcomingDates(event, 1, today, now)[0] === today) {
      const editions = next.filter((t) => t.eventId === event.id);
      const last = editions.reduce((max, t) => Math.max(max, t.eventNumber ?? 0), editions.length);
      next.push(buildEdition(event, today, now, last + 1));
    }
  }
  store(events);
  return next;
}
