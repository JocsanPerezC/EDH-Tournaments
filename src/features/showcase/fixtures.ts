import { playerEvents } from '@/domain/eventStandings';
import type { PlayerStatisticsData } from '@/features/player/PlayerStatisticsPage';
import type { Player, Pod, Round, Tournament } from '@/domain/types';
import { standings } from '@/domain/scoring';
import { tournamentStatistics, winMethodStatistics } from '@/domain/statistics';
import type { WinMethod } from '@/domain/winMethods';
import type { AdminOverview, AdminProfile } from '@/data/adminRepository';
import type { PublicProfile } from '@/data/publicProfileRepository';
import type { MyData } from '@/data/accountExportRepository';
import { newEventDraft, type EventDetail, type EventSeries } from '@/domain/events';
import { eventLocation, newVenueDraft, type Venue } from '@/domain/venues';

// Datos estáticos del muestrario: no se guardan ni salen de esta página.

export const showcaseVenues: Venue[] = [
  {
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

const event: EventSeries = {
  ...newEventDraft(),
  ...eventLocation(showcaseVenues[0]),
  id: 'showcase-sabados',
  name: 'Sábados de Commander',
  weekdays: [6],
  price: '₡3000',
  maxBracket: 3,
  exceptions: [],
  completed: 2,
  target: 8,
  activeDates: [],
};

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

export const showcasePlayers: Player[] = [
  {
    id: 'p-ana',
    name: 'Ana Rojas',
    active: true,
    tieBreaker: 1,
    avatarUrl: '/default-avatar.svg',
    deck: {
      name: 'Atraxa contadores',
      url: 'https://moxfield.com/decks/showcase',
      commander: "Atraxa, Praetors' Voice",
      colors: 'WUBG',
    },
  },
  { id: 'p-bruno', name: 'Bruno Vega', active: true, tieBreaker: 2 },
  { id: 'p-carla', name: 'Carla Mora', active: true, tieBreaker: 3 },
  { id: 'p-diego', name: 'Diego León', active: true, tieBreaker: 4 },
  { id: 'p-elena', name: 'Elena Solís', active: true, tieBreaker: 5 },
  { id: 'p-felipe', name: 'Felipe Araya', active: true, tieBreaker: 6 },
  { id: 'p-gabi', name: 'Gabriela Ruiz', active: true, tieBreaker: 7 },
  { id: 'p-hugo', name: 'Hugo Castro', active: false, tieBreaker: 8 },
];

export const showcaseNames: Record<string, string> = Object.fromEntries(
  showcasePlayers.map((player) => [player.id, player.name]),
);

const tableA = ['p-ana', 'p-bruno', 'p-carla', 'p-diego'];
const tableB = ['p-elena', 'p-felipe', 'p-gabi', 'p-hugo'];

export const podEmpty: Pod = { id: 'pod-empty', number: 1, playerIds: tableA };

export const podPartial: Pod = {
  id: 'pod-partial',
  number: 2,
  playerIds: tableB,
  results: [
    { playerId: 'p-elena', points: 4, kills: 2, outcome: 'win' },
    { playerId: 'p-felipe', points: 1, kills: 0, outcome: 'loss' },
  ],
};

export const podComplete: Pod = {
  id: 'pod-complete',
  number: 1,
  // Terminó 41:30 después del inicio de la ronda 1 (roundCompleted).
  finishedAt: '2026-10-24T18:41:30.000Z',
  playerIds: tableA,
  results: [
    { playerId: 'p-ana', points: 5, kills: 2, outcome: 'win' },
    { playerId: 'p-bruno', points: 2, kills: 1, outcome: 'loss' },
    { playerId: 'p-carla', points: 1, kills: 0, outcome: 'loss' },
    { playerId: 'p-diego', points: 2, kills: 1, outcome: 'draw' },
  ],
};

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

export const roundCompleted: Round = {
  id: 'round-1',
  number: 1,
  status: 'completada',
  seed: 1,
  startedAt: '2026-10-24T18:00:00.000Z',
  endedAt: '2026-10-24T18:52:30.000Z',
  pods: [
    podComplete,
    {
      id: 'pod-r1-b',
      number: 2,
      playerIds: tableB,
      results: [
        { playerId: 'p-elena', points: 5, kills: 1, outcome: 'win' },
        { playerId: 'p-felipe', points: 0, kills: 0, outcome: 'loss' },
        { playerId: 'p-gabi', points: 3, kills: 2, outcome: 'loss' },
        { playerId: 'p-hugo', points: 1, kills: 1, outcome: 'loss' },
      ],
    },
  ],
};

export const roundActive: Round = {
  id: 'round-2',
  number: 2,
  status: 'activa',
  seed: 2,
  startedAt: minutesAgo(25),
  pods: [{ ...podEmpty, id: 'pod-r2-a' }, podPartial],
};

export const roundDraft: Round = {
  id: 'round-3',
  number: 3,
  status: 'borrador',
  seed: 3,
  pods: [
    { id: 'pod-r3-a', number: 1, playerIds: ['p-ana', 'p-elena', 'p-carla'] },
    { id: 'pod-r3-b', number: 2, playerIds: ['p-bruno', 'p-felipe', 'p-gabi', 'p-diego'] },
  ],
};

export const showcaseTournament: Tournament = {
  id: 'showcase',
  ownerId: 'showcase-organizer',
  name: 'Commander de sábado',
  format: 'Commander',
  information: '',
  plannedRounds: 3,
  status: 'activo',
  isPublic: true,
  publicSlug: 'commander-de-sabado',
  maxPlayers: 32,
  maxTables: 8,
  players: showcasePlayers,
  rounds: [roundCompleted, roundActive],
  createdAt: '2026-10-24T17:30:00.000Z',
};

export const showcaseStandings = standings(showcaseTournament);

const showcaseDecks = [
  { name: 'Superfriends', url: '', commander: "Atraxa, Praetors' Voice", colors: 'WUBG' },
  { name: 'Goblins', url: '', commander: 'Krenko, Mob Boss', colors: 'R' },
  { name: 'Dragones', url: '', commander: 'The Ur-Dragon', colors: 'WUBRG' },
];
/** Cómo ganó el ganador de cada mesa de ejemplo (regla "Forma de victoria"). */
const showcaseWinMethods: Record<string, WinMethod> = {
  'pod-complete': 'combo',
  'pod-r1-b': 'combat',
  'full-2-a': 'combo',
  'full-2-b': 'poison',
  'full-3-a': 'combo',
  'full-3-b': 'noncombat',
};
const withWinMethods = (tournament: Tournament): Tournament => ({
  ...tournament,
  tracksWinMethod: true,
  rounds: tournament.rounds.map((round) => ({
    ...round,
    pods: round.pods.map((pod) => ({
      ...pod,
      results: pod.results?.map((result) =>
        result.outcome === 'win' ? { ...result, winMethod: showcaseWinMethods[pod.id] } : result,
      ),
    })),
  })),
});

/** Los tres primeros jugadores eligen mazo, para las estadísticas por comandante. */
const withDecks = (tournament: Tournament): Tournament => ({
  ...tournament,
  players: tournament.players.map((player, index) =>
    index < showcaseDecks.length ? { ...player, deck: showcaseDecks[index] } : player,
  ),
});

/** "Mis torneos" del organizador de muestra: varios estados y formatos para los filtros. */
export const showcaseOrganizerTournaments: Tournament[] = [
  showcaseTournament,
  { ...showcaseTournament, id: 'tournament-pauper', name: 'Liga Pauper', format: 'Pauper' },
  withWinMethods(
    withDecks({
      ...showcaseTournament,
      id: 'tournament-old',
      name: 'Copa de octubre',
      status: 'finalizado',
    }),
  ),
  withWinMethods(
    withDecks({
      ...showcaseTournament,
      id: 'tournament-modern',
      name: 'Modern Night',
      format: 'Modern',
      status: 'finalizado',
    }),
  ),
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
export const showcaseStatistics = tournamentStatistics(showcaseTournament);
type Line = [string, number, number, 'win' | 'loss' | 'draw'];
const completedPod = (id: string, number: number, lines: Line[], finishedAt?: string): Pod => ({
  id,
  number,
  finishedAt,
  playerIds: lines.map(([playerId]) => playerId),
  results: lines.map(([playerId, points, kills, outcome]) => ({
    playerId,
    points,
    kills,
    outcome,
  })),
});

// Una noche de tres rondas: suficiente para que casi todos los récords tengan dueño.
const showcaseFullTournament: Tournament = withWinMethods({
  ...showcaseTournament,
  rounds: [
    roundCompleted,
    {
      id: 'full-2',
      number: 2,
      status: 'completada',
      seed: 2,
      startedAt: '2026-10-24T19:00:00.000Z',
      pods: [
        completedPod(
          'full-2-a',
          1,
          [
            ['p-ana', 6, 2, 'win'],
            ['p-bruno', 4, 1, 'loss'],
            ['p-elena', 2, 0, 'loss'],
            ['p-gabi', 3, 1, 'draw'],
          ],
          '2026-10-24T19:44:10.000Z',
        ),
        completedPod(
          'full-2-b',
          2,
          [
            ['p-carla', 1, 0, 'loss'],
            ['p-diego', 3, 1, 'draw'],
            ['p-felipe', 4, 2, 'win'],
            ['p-hugo', 3, 1, 'draw'],
          ],
          '2026-10-24T19:52:00.000Z',
        ),
      ],
    },
    {
      id: 'full-3',
      number: 3,
      status: 'completada',
      seed: 3,
      startedAt: '2026-10-24T20:00:00.000Z',
      pods: [
        completedPod(
          'full-3-a',
          1,
          [
            ['p-ana', 7, 3, 'win'],
            ['p-bruno', 6, 2, 'loss'],
            ['p-felipe', 2, 0, 'loss'],
            ['p-diego', 3, 1, 'draw'],
          ],
          '2026-10-24T20:38:30.000Z',
        ),
        completedPod(
          'full-3-b',
          2,
          [
            ['p-elena', 9, 3, 'win'],
            ['p-carla', 1, 0, 'loss'],
            ['p-gabi', 4, 1, 'loss'],
            ['p-hugo', 2, 1, 'loss'],
          ],
          '2026-10-24T20:31:20.000Z',
        ),
      ],
    },
  ],
});
export const showcaseFullStatistics = tournamentStatistics(showcaseFullTournament);
export const showcaseWinMethodStatistics = winMethodStatistics(showcaseFullTournament);
export const showcaseEmptyStatistics = tournamentStatistics({ ...showcaseTournament, rounds: [] });
export const showcaseJoinPreview = { token: 'k7q2m9xa4p', code: 'K7Q2M9' };

export const showcasePlayerStatistics: PlayerStatisticsData = {
  winTimes: { timedWins: 5, averageSeconds: 2320, fastestSeconds: 1880 },
  winMethods: [
    { method: 'combo', wins: 4, averageSeconds: 2210 },
    { method: 'combat', wins: 2, averageSeconds: 2680 },
    { method: 'noncombat', wins: 1 },
  ],
  statistics: {
    tournamentsPlayed: 4,
    roundsPlayed: 12,
    wins: 7,
    losses: 4,
    draws: 1,
    points: 28,
    kills: 9,
    podiums: 2,
  },
  events: playerEvents([
    {
      ...showcaseEventDetail,
      id: 'league',
      name: 'Liga de los jueves',
      status: 'active',
      endsOn: null,
      target: null,
      me: showcaseLeague[0].players[0].profileId!,
      tournaments: showcaseLeague,
    },
    {
      ...showcaseEventDetail,
      id: 'league-ended',
      name: 'Copa de octubre',
      status: 'ended',
      me: showcaseLeague[0].players[0].profileId!,
      tournaments: showcaseLeague.slice(0, 2),
    },
  ]),
  recent: (['win', 'win', 'loss', 'draw', 'win'] as const).map((outcome, index) => ({
    tournamentName: 'Commander Night',
    roundNumber: 5 - index,
    outcome,
    points: outcome === 'win' ? 4 : outcome === 'draw' ? 2 : 0,
    kills: 1,
  })),
  history: [
    ['Commander Night', 3, 8, false, 4, 3, 1, 0, 12],
    ['Liga de octubre', 1, 10, true, 4, 3, 0, 1, 11],
    ['cEDH Showdown', 6, 12, true, 4, 1, 3, 0, 5],
  ].map(
    ([name, position, playerCount, isFinal, roundsPlayed, wins, losses, draws, points], index) => ({
      id: `history-${index}`,
      name: String(name),
      format: 'Commander',
      publicSlug: `showcase-${index}`,
      createdAt: new Date(2026, 9, 24 - index * 14).toISOString(),
      playerCount: Number(playerCount),
      position: Number(position),
      isFinal: Boolean(isFinal),
      roundsPlayed: Number(roundsPlayed),
      wins: Number(wins),
      losses: Number(losses),
      draws: Number(draws),
      points: Number(points),
      kills: 3,
    }),
  ),
};

/** Perfil público (/u/:apodo) con el mismo historial y el mazo de cada inscripción. */
const showcaseProfileDecks = [
  { name: 'Superfriends', url: '', commander: "Atraxa, Praetors' Voice", colors: 'WUBG' },
  { name: 'Goblins', url: '', commander: 'Krenko, Mob Boss', colors: 'R' },
  { name: 'Superfriends', url: '', commander: "Atraxa, Praetors' Voice", colors: 'WUBG' },
];
export const showcasePublicProfile: PublicProfile = {
  nickname: 'ana-commander',
  memberSince: new Date(2026, 7, 2).toISOString(),
  history: showcasePlayerStatistics.history.map((entry, index) => ({
    ...entry,
    deck: showcaseProfileDecks[index],
  })),
  recent: showcasePlayerStatistics.recent,
  winTimes: showcasePlayerStatistics.winTimes ?? { timedWins: 0 },
  winMethods: showcasePlayerStatistics.winMethods ?? [],
};

/** Mis datos (/mis-datos) de una cuenta de jugador de ejemplo. */
export const showcaseMyData: MyData = {
  generatedAt: new Date(2026, 10, 29, 18, 30).toISOString(),
  account: {
    email: 'ana@example.com',
    nickname: 'ana-commander',
    displayName: 'Ana',
    role: 'player',
    authProvider: 'google',
    createdAt: new Date(2026, 7, 2).toISOString(),
    termsAcceptedAt: new Date(2026, 7, 2).toISOString(),
    privacyAcceptedAt: new Date(2026, 7, 2).toISOString(),
    profileVisibility: 'public',
  },
  decks: [
    {
      id: 'deck-1',
      name: 'Superfriends',
      url: 'https://moxfield.com/decks/ejemplo',
      commanderName: "Atraxa, Praetors' Voice",
      colorIdentity: 'WUBG',
      createdAt: new Date(2026, 7, 10).toISOString(),
    },
  ],
  playedTournaments: showcasePublicProfile.history.map((entry) => ({
    id: entry.id,
    name: entry.name,
    format: entry.format,
    createdAt: entry.createdAt,
    participantName: 'Ana',
    deck: entry.deck,
    result: entry,
  })),
};

const adminProfile = (
  id: string,
  displayName: string,
  nickname: string,
  role: AdminProfile['role'],
  createdAt: string,
): AdminProfile => ({ id, displayName, nickname, role, createdAt, consentPending: false });

/** Consola de administración: cuentas y torneos de ejemplo, del más reciente al más antiguo. */
export const showcaseAdminOverview: AdminOverview = {
  profiles: [
    adminProfile('acc-1', 'Valeria Mora', 'Vale', 'organizer', '2026-11-20T10:00:00Z'),
    adminProfile('acc-2', 'Diego Solís', 'Dieguito', 'organizer', '2026-11-12T10:00:00Z'),
    adminProfile('acc-3', 'Ana Jiménez', 'Anita', 'player', '2026-11-02T10:00:00Z'),
    adminProfile('acc-4', 'Luis Rojas', 'Lucho', 'organizer', '2026-10-18T10:00:00Z'),
    adminProfile('acc-5', 'Sofía Vargas', 'Sofi', 'admin', '2026-10-01T10:00:00Z'),
    {
      ...adminProfile('acc-6', 'Carlos Méndez', '', 'player', '2026-09-21T10:00:00Z'),
      consentPending: true,
    },
    {
      ...adminProfile('acc-7', 'Marta Quesada', 'Marta', 'player', '2026-08-30T10:00:00Z'),
      suspendedAt: '2026-11-10T10:00:00Z',
    },
  ],
  activePlayerCount: 58,
  tournaments: [
    ['t-1', 'acc-1', 'Liga de los jueves', 'activo', true, 14, 3],
    ['t-2', 'acc-2', 'Commander Night', 'activo', false, 8, 1],
    ['t-3', 'acc-4', 'Copa Brawl de octubre', 'finalizado', true, 22, 5],
    ['t-4', 'acc-1', 'Precon Party', 'finalizado', true, 12, 4],
    ['t-5', 'acc-9', 'Torneo de verano', 'finalizado', false, 6, 3],
  ].map(([id, ownerId, name, status, isPublic, playerCount, roundCount], index) => ({
    id: String(id),
    ownerId: String(ownerId),
    name: String(name),
    format: 'Commander',
    status: String(status),
    isPublic: Boolean(isPublic),
    createdAt: `2026-11-${String(24 - index * 4).padStart(2, '0')}T18:00:00Z`,
    playerCount: Number(playerCount),
    roundCount: Number(roundCount),
    eventId: id === 't-1' ? 'ev-1' : id === 't-4' ? 'ev-2' : undefined,
  })),
  events: [
    {
      id: 'ev-1',
      name: 'Liga de los jueves',
      format: 'Commander',
      ownerId: 'acc-1',
      venueId: 've-1',
      status: 'active',
      closed: false,
      visibility: 'public',
      hidden: false,
      imageUrl: '/og-image.png',
      tournamentCount: 1,
    },
    {
      id: 'ev-2',
      name: 'Precon Party',
      format: 'Precon',
      ownerId: 'acc-1',
      venueId: 've-2',
      status: 'ended',
      closed: true,
      visibility: 'unlisted',
      hidden: false,
      tournamentCount: 1,
    },
    {
      id: 'ev-3',
      name: 'Spam de prueba',
      format: 'Commander',
      ownerId: 'acc-2',
      venueId: 've-3',
      status: 'paused',
      closed: false,
      visibility: 'private',
      hidden: true,
      tournamentCount: 0,
    },
  ],
  venues: (
    [
      ['ve-1', 'acc-1', 'La Taberna del Dragón', 'CR', 'San José', 'Escazú', true, false],
      ['ve-2', 'acc-1', 'Casa de Vale', 'CR', 'Heredia', 'Barva', false, false],
      ['ve-3', 'acc-2', 'Mesa Redonda', 'ES', 'Madrid', 'Madrid', false, true],
    ] as const
  ).map(([id, ownerId, name, country, province, canton, isPublic, hidden]) => ({
    id,
    ownerId,
    name,
    country,
    province,
    canton,
    isPublic,
    hidden,
    eventCount: 1,
  })),
  errors: [
    {
      id: 1,
      kind: 'render',
      message: "Cannot read properties of undefined (reading 'players')",
      stack:
        "TypeError: Cannot read properties of undefined (reading 'players')\n    at Rounds (/assets/routes-a1b2.js:12:3401)\n    at div\n    at TournamentLayout",
      route: '/tournaments/[id]/rounds',
      version: '2d853d5',
      browser: 'Safari · iOS',
      occurrences: 7,
      lastProfileId: 'acc-1',
      firstSeenAt: '2026-11-24T18:00:00Z',
      lastSeenAt: '2026-11-25T19:12:00Z',
      resolved: false,
    },
    {
      id: 2,
      kind: 'request',
      message:
        'POST /rest/v1/rpc/save_event → 403: 42501 permission denied for function save_event',
      stack: '',
      route: '/eventos/nuevo',
      version: '2d853d5',
      browser: 'Chrome · Android',
      occurrences: 1,
      firstSeenAt: '2026-11-25T17:40:00Z',
      lastSeenAt: '2026-11-25T17:40:00Z',
      resolved: false,
    },
  ],
};
