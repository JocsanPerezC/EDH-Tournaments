import type { TableReport } from '@/domain/tableReport';
import type { Player, Pod, Round, Tournament } from '@/domain/types';
import { atraxa, kinnan, krenko, meren, urDragon } from '@/features/showcase/fixtures/decks';
import { FREE_TABLES_ROUNDS } from '@/domain/freeTables';
import { standings } from '@/domain/scoring';

export const showcasePlayers: Player[] = [
  {
    id: 'p-ana',
    name: 'Ana Rojas',
    active: true,
    tieBreaker: 1,
    hasAccount: true,
    avatarUrl: '/default-avatar.svg',
    deck: { ...atraxa, name: 'Atraxa contadores', url: 'https://moxfield.com/decks/showcase' },
  },
  { id: 'p-bruno', name: 'Bruno Vega', active: true, tieBreaker: 2, hasAccount: true, deck: meren },
  { id: 'p-carla', name: 'Carla Mora', active: true, tieBreaker: 3 },
  { id: 'p-diego', name: 'Diego León', active: true, tieBreaker: 4, deck: urDragon },
  { id: 'p-elena', name: 'Elena Solís', active: true, tieBreaker: 5, deck: krenko },
  { id: 'p-felipe', name: 'Felipe Araya', active: true, tieBreaker: 6, deck: kinnan },
  { id: 'p-gabi', name: 'Gabriela Ruiz', active: true, tieBreaker: 7 },
  { id: 'p-hugo', name: 'Hugo Castro', active: false, tieBreaker: 8 },
];

export const showcasePlayersById: Record<string, Player> = Object.fromEntries(
  showcasePlayers.map((player) => [player.id, player]),
);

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

/** Lo que envió la mesa 1 desde Life Counter, sin confirmar. */
export const podReport: TableReport = {
  podId: 'pod-reported',
  reporter: 'Bruno',
  finishedAt: minutesAgo(2),
  reportedAt: minutesAgo(2),
  corrected: false,
  status: 'pending',
  results: tableA.map((playerId, index) => ({
    playerId,
    points: index ? 1 : 3,
    kills: index ? 0 : 2,
    firstBlood: !index,
    outcome: index ? 'loss' : 'win',
    winMethod: index ? undefined : 'combo',
  })),
};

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

export const showcaseJoinPreview = { token: 'k7q2m9xa4p', code: 'K7Q2M9' };

/** Cinco mesas con todos los estados, para la vista pública y la pantalla grande. */
export const showcaseBusyTournament: Tournament = {
  ...showcaseTournament,
  tracksFirstBlood: true,
  tracksWinMethod: true,
  rounds: [
    roundCompleted,
    {
      ...roundActive,
      pods: [
        { ...podEmpty, id: 'busy-1' },
        {
          ...podComplete,
          id: 'busy-2',
          number: 2,
          finishedAt: minutesAgo(3),
          results: podComplete.results?.map((result) => ({
            ...result,
            outcome: result.outcome === 'win' ? 'win' : 'loss',
            firstBlood: result.outcome === 'win',
            winMethod: result.outcome === 'win' ? 'combo' : undefined,
          })),
        },
        { id: 'busy-3', number: 3, playerIds: ['p-elena', 'p-felipe', 'p-gabi'] },
        {
          id: 'busy-4',
          number: 4,
          playerIds: tableB,
          results: tableB.map((playerId) => ({
            playerId,
            points: 1,
            kills: 0,
            outcome: 'draw' as const,
          })),
        },
        { id: 'busy-5', number: 5, playerIds: [...tableA, 'p-felipe'] },
        {
          id: 'busy-6',
          number: 6,
          playerIds: [...tableB, 'p-bruno'],
          results: [...tableB, 'p-bruno'].map((playerId, index) => ({
            playerId,
            points: index ? 1 : 5,
            kills: index ? 0 : 4,
            outcome: index ? ('loss' as const) : ('win' as const),
            winMethod: index ? undefined : ('combo' as const),
          })),
        },
      ],
    },
  ],
};

/** Mesas libres: una terminada hace rato, otra recién, una en juego y tres personas esperando. */
const freeGame = (
  number: number,
  table: number,
  playerIds: string[],
  started: number,
  ended?: number,
): Round => ({
  id: `free-${number}`,
  number,
  status: ended === undefined ? 'activa' : 'completada',
  seed: 0,
  startedAt: minutesAgo(started),
  endedAt: ended === undefined ? undefined : minutesAgo(ended),
  pods: [
    {
      id: `free-pod-${number}`,
      number: table,
      playerIds,
      ...(ended === undefined
        ? {}
        : {
            finishedAt: minutesAgo(ended),
            results: playerIds.map((playerId, index) => ({
              playerId,
              points: index ? 0 : 3,
              kills: 0,
              outcome: index ? ('loss' as const) : ('win' as const),
            })),
          }),
    },
  ],
});

export const showcaseFreeTournament: Tournament = {
  ...showcaseTournament,
  name: 'Tarde casual',
  freeTables: true,
  plannedRounds: FREE_TABLES_ROUNDS,
  tracksKills: false,
  rounds: [
    freeGame(1, 1, ['p-ana', 'p-bruno', 'p-carla'], 120, 62),
    freeGame(2, 2, ['p-elena', 'p-felipe', 'p-gabi', 'p-diego'], 110, 38),
    freeGame(3, 1, ['p-bruno', 'p-elena', 'p-diego'], 24),
  ],
};

/** Dual Commander con parejas fijas: cinco parejas, así que en cada ronda una descansa. */
const pairMembers: [string, Player['deck']?][] = [
  ['Jocsan', atraxa],
  ['Valeska', krenko],
  ['Adrián', meren],
  ['Miguel'],
  ['Víctor', urDragon],
  ['Gabriel', kinnan],
  ['Juan'],
  ['Heiner', krenko],
  ['Andrés'],
  ['Luis', meren],
];
const pairIds = pairMembers.map((_, index) => `d-${index}`);
const pairTable = (id: string, number: number, first: number): Pod => {
  const playerIds = pairIds.slice(first, first + 4);
  return {
    id,
    number,
    playerIds,
    results: playerIds.map((playerId, index) => ({
      playerId,
      points: index < 2 ? 3 : 0,
      kills: 0,
      outcome: index < 2 ? ('win' as const) : ('loss' as const),
    })),
  };
};
export const showcasePairsTournament: Tournament = {
  ...showcaseTournament,
  id: 'showcase-pairs',
  name: 'Dual Commander de viernes',
  format: 'Dual Commander',
  fixedPairs: true,
  tracksKills: false,
  players: pairMembers.map(([name, deck], index) => ({
    id: pairIds[index],
    name,
    active: true,
    tieBreaker: index + 1,
    pairId: `pair-${Math.floor(index / 2)}`,
    deck,
  })),
  rounds: [
    {
      ...roundCompleted,
      id: 'pairs-1',
      pods: [
        pairTable('pairs-1-a', 1, 0),
        pairTable('pairs-1-b', 2, 4),
        {
          id: 'pairs-1-c',
          number: 3,
          playerIds: pairIds.slice(8),
          results: pairIds.slice(8).map((playerId) => ({
            playerId,
            points: 3,
            kills: 0,
            outcome: 'win' as const,
          })),
        },
      ],
    },
    {
      ...roundActive,
      id: 'pairs-2',
      pods: [
        { id: 'pairs-2-a', number: 1, playerIds: [...pairIds.slice(0, 2), ...pairIds.slice(4, 6)] },
        { id: 'pairs-2-b', number: 2, playerIds: [...pairIds.slice(8), ...pairIds.slice(2, 4)] },
        { id: 'pairs-2-c', number: 3, playerIds: pairIds.slice(6, 8) },
      ],
    },
  ],
};

/** Parejas fijas en mesas libres: una mesa terminada, otra en juego, una pareja libre y alguien solo. */
export const showcaseFreePairsTournament: Tournament = {
  ...showcasePairsTournament,
  id: 'showcase-free-pairs',
  name: 'Duelos de parejas',
  freeTables: true,
  plannedRounds: FREE_TABLES_ROUNDS,
  players: showcasePairsTournament.players.map((player, index) =>
    index < 8 ? player : { ...player, pairId: undefined },
  ),
  rounds: [
    { ...freeGame(1, 1, pairIds.slice(0, 4), 95, 40), pods: [pairTable('free-pairs-1', 1, 0)] },
    freeGame(2, 2, [...pairIds.slice(0, 2), ...pairIds.slice(4, 6)], 18),
  ],
};
