import type { PublicTournament } from '@/domain/publicTournaments';
import type { Tournament } from '@/domain/types';
import { newEventDraft, type EventDetail, type EventSeries } from '@/domain/events';
import {
  eventLocation,
  newVenueDraft,
  type SharedVenue,
  type SimilarVenue,
  type Venue,
  type VenuePermission,
} from '@/domain/venues';
import {
  showcasePlayers,
  roundCompleted,
  showcaseTournament,
} from '@/features/showcase/fixtures/tournaments';
import { withDecks } from '@/features/showcase/fixtures/organizer';

// Datos estáticos del muestrario: no se guardan ni salen de esta página.
export const showcaseVenues: Venue[] = [
  {
    imageUrl: '/og-image.png',
    ...newVenueDraft(),
    country: 'CR',
    id: 'sede-mesa',
    isPublic: true,
    name: 'La Mesa de Cartas',
    province: 'Alajuela',
    canton: 'San Carlos',
    district: 'Quesada',
    address: 'Avenida Central',
    phone: '+506 2000 0000',
    website: 'https://example.org/',
    latitude: 10.32,
    longitude: -84.43,
  },
  {
    ...newVenueDraft(),
    country: 'CR',
    id: 'sede-dado',
    isPublic: true,
    name: 'El Dado Azul',
    province: 'San José',
    canton: 'Montes de Oca',
    district: 'San Pedro',
    latitude: 9.93,
    longitude: -84.05,
  },
];

/** La sede que otro organizador ya agregó, en «Agregar sede». */
export const showcaseSimilar: SimilarVenue[] = [
  { ...showcaseVenues[1], ownerName: 'Ana', relation: 'none' },
];

export const showcasePermissions: VenuePermission[] = [
  {
    id: 'permiso-bruno',
    venueId: 'sede-mesa',
    venueName: 'La Mesa de Cartas',
    status: 'pending',
    message: 'Hola. Organizo Commander casual los domingos y me gustaría hacerlo en la tienda.',
    name: 'Bruno',
  },
  {
    id: 'permiso-carla',
    venueId: 'sede-mesa',
    venueName: 'La Mesa de Cartas',
    status: 'accepted',
    message: '',
    name: 'Carla',
  },
];

export const showcaseShared: SharedVenue[] = [
  {
    ...showcaseVenues[1],
    id: 'sede-torre',
    name: 'La Torre',
    address: 'Calle 3, local 4',
    ownerName: 'Ana',
    permissionId: 'permiso-torre',
    status: 'accepted',
  },
  {
    ...newVenueDraft(),
    country: 'CR',
    id: 'sede-cafe',
    isPublic: true,
    name: 'Cartas y Café',
    province: 'Alajuela',
    canton: 'Alajuela',
    ownerName: 'Diego',
    permissionId: 'permiso-cafe',
    status: 'pending',
  },
];

const event: EventSeries = {
  ...newEventDraft(),
  ...eventLocation(showcaseVenues[0]),
  id: 'showcase-sabados',
  name: 'Sábados de Commander',
  weekdays: [6],
  price: '₡3000',
  companionUrl: 'https://magic.wizards.com/en/products/companion-app',
  maxBracket: 3,
  exceptions: [],
  completed: 2,
  target: 8,
  activeDates: [],
};

const publicTournament: PublicTournament = {
  id: 'showcase-publico',
  name: 'cEDH de medianoche',
  format: 'cEDH',
  publicSlug: 'showcase-publico',
  createdAt: new Date(2026, 10, 20).toISOString(),
  plannedRounds: 3,
  maxPlayers: 32,
  maxBracket: 5,
  players: 12,
  rounds: 1,
  place: showcaseVenues[0],
};

/** Torneos sueltos públicos, para Explorar; el segundo no dice dónde se juega. */
export const showcasePublicTournaments: PublicTournament[] = [
  publicTournament,
  {
    ...publicTournament,
    id: 'showcase-publico-2',
    name: 'Oathbreaker de estreno',
    format: 'Oathbreaker',
    publicSlug: 'showcase-publico-2',
    maxBracket: null,
    players: 0,
    rounds: 0,
    place: null,
  },
];

export const showcaseEvents: EventSeries[] = [
  event,
  {
    ...event,
    id: 'showcase-viernes',
    imageUrl: '/og-image.png',
    name: 'Viernes de Modern',
    format: 'Modern',
    weekdays: [5],
    startTime: '18:00',
    maxBracket: null,
    ...eventLocation(showcaseVenues[1]),
    price: '₡5000',
  },
];

export const showcaseEventDetail: EventDetail = {
  ...event,
  canManage: true,
  startsOn: '2026-10-24',
  exceptions: [{ date: '2026-10-31', status: 'missed', players: 2 }],
  tournaments: ['2026-10-24', '2026-11-07'].map((eventDate, index) =>
    withDecks({
      ...showcaseTournament,
      id: 'edition-' + index,
      eventId: event.id,
      eventNumber: index + 1,
      eventDate,
      createdAt: eventDate + 'T20:00:00Z',
      status: 'finalizado',
      rounds: [roundCompleted],
      players: showcasePlayers.map((p) => ({ ...p, profileId: p.id })),
    }),
  ),
};

/** Liga con asistencia distinta en cada fecha, para las estadísticas del organizador. */
export const showcaseLeague: Tournament[] = [
  [0, 4],
  [0, 7],
  [2, 8],
  [1, 6],
].map(([from, to], index) => {
  const [base] = showcaseEventDetail.tournaments;
  const players = base.players.slice(from, to);
  const ids = new Set(players.map((player) => player.id));
  const eventDate = `2026-11-${String(5 + index * 7).padStart(2, '0')}`;
  return {
    ...base,
    id: `league-${index}`,
    name: `Liga de los jueves · Fecha ${index + 1}`,
    eventNumber: index + 1,
    eventDate,
    createdAt: `${eventDate}T20:00:00Z`,
    players,
    rounds: base.rounds.map((round) => ({
      ...round,
      pods: round.pods.map((pod) => ({
        ...pod,
        playerIds: pod.playerIds.filter((id) => ids.has(id)),
        results: pod.results?.filter((result) => ids.has(result.playerId)),
      })),
    })),
  };
});
