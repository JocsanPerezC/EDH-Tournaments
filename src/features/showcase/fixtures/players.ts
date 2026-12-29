import { playerEvents } from '@/domain/eventStandings';
import type { PlayerStatisticsData } from '@/features/player/components/StatisticsLedger';
import type { PlayerTournament, PlayerTournamentResult } from '@/data/playerRepository';
import { playerSpot, type PlayerSpot } from '@/domain/playerSpot';
import { atraxa } from '@/features/showcase/fixtures/decks';
import { showcaseBusyTournament } from '@/features/showcase/fixtures/tournaments';
import type { PublicProfile } from '@/data/publicProfileRepository';
import type { MyData } from '@/data/accountExportRepository';
import { showcaseEventDetail, showcaseLeague } from '@/features/showcase/fixtures/events';

/** El mazo de cada inscripción del historial de ejemplo. */
const showcaseProfileDecks = [
  {
    name: 'Superfriends',
    url: '',
    commander: "Atraxa, Praetors' Voice",
    commanderImage:
      'https://cards.scryfall.io/art_crop/front/d/0/d0d33d52-3d28-4635-b985-51e126289259.jpg?1783930136',
    colors: 'WUBG',
  },
  {
    name: 'Goblins',
    url: '',
    commander: 'Krenko, Mob Boss',
    commanderImage:
      'https://cards.scryfall.io/art_crop/front/8/2/824b2d73-2151-4e5e-9f05-8f63e2bdcaa9.jpg?1783909065',
    colors: 'R',
  },
  {
    name: 'Superfriends',
    url: '',
    commander: "Atraxa, Praetors' Voice",
    commanderImage:
      'https://cards.scryfall.io/art_crop/front/d/0/d0d33d52-3d28-4635-b985-51e126289259.jpg?1783930136',
    colors: 'WUBG',
  },
];

export const showcasePlayerStatistics: PlayerStatisticsData = {
  winTimes: { timedWins: 5, averageSeconds: 2320, fastestSeconds: 1880 },
  winMethods: [
    { method: 'combo', wins: 4, averageSeconds: 2210 },
    { method: 'combat', wins: 2, averageSeconds: 2680 },
    { method: 'noncombat', wins: 1 },
  ],
  table: {
    games: 6,
    averageMulligans: 0.8,
    firstGames: 2,
    firstWins: 1,
    averageSeconds: 1130,
    outs: [
      { reason: 'commander', count: 2 },
      { reason: 'life', count: 1 },
    ],
  },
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
  recent: (['win', 'win', 'loss', 'draw', 'win'] as const).map((outcome, index) => ({
    tournamentName: index < 3 ? 'Commander Night' : 'Liga de octubre',
    roundNumber: [3, 2, 1, 4, 3][index],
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
      deck: showcaseProfileDecks[index],
    }),
  ),
};

export const showcasePlayerEvents = playerEvents([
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
]);

/** Perfil público (/u/:apodo) con el mismo historial. */
export const showcasePublicProfile: PublicProfile = {
  nickname: 'ana-commander',
  memberSince: new Date(2026, 7, 2).toISOString(),
  history: showcasePlayerStatistics.history,
  recent: showcasePlayerStatistics.recent,
  winTimes: showcasePlayerStatistics.winTimes ?? { timedWins: 0 },
  winMethods: showcasePlayerStatistics.winMethods ?? [],
  decks: showcaseProfileDecks
    .slice(0, 2)
    .map((deck) => ({ ...deck, url: 'https://moxfield.com/decks/ejemplo' })),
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
    profileVisibility: 'friends',
  },
  friends: ['DragonTico', 'mari_blue'],
  followedVenues: ['La Mesa de Cartas', 'El Dado Azul'],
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

/** El Inicio de quien juega: en su mesa, con la mesa ganada y sin empezar (todavía elige mazo). */
export const showcaseDuels: { tournament: PlayerTournament; spot?: PlayerSpot }[] = [
  { id: 'duel-table', name: 'Commander de sábado', deck: atraxa, pod: 0 },
  { id: 'duel-won', name: 'Liga de los jueves', deck: atraxa, pod: 1 },
  { id: 'duel-waiting', name: 'Copa de diciembre', deck: undefined, pod: undefined },
].map(({ id, name, deck, pod }) => ({
  tournament: {
    id,
    name,
    deck,
    format: 'Commander',
    status: 'activo',
    publicSlug: id,
    plannedRounds: 3,
    roundCount: pod === undefined ? 0 : 2,
    completedRounds: pod === undefined ? 0 : 1,
    participantName: 'Ana Rojas',
    createdAt: showcaseBusyTournament.createdAt,
    deckLocked: pod !== undefined,
  },
  spot:
    pod === undefined
      ? undefined
      : playerSpot(
          {
            ...showcaseBusyTournament,
            rounds: showcaseBusyTournament.rounds.map((round, index) =>
              index ? { ...round, pods: [round.pods[pod]] } : round,
            ),
          },
          'Ana Rojas',
        ),
}));

/** El último torneo que jugó, para «Lo último» del Inicio. */
export const showcaseLastTournament: {
  tournament: PlayerTournament;
  result: PlayerTournamentResult;
} = {
  tournament: {
    id: showcasePlayerStatistics.history[1].id,
    name: showcasePlayerStatistics.history[1].name,
    format: 'Commander',
    status: 'finalizado',
    publicSlug: 'showcase-1',
    plannedRounds: 4,
    roundCount: 4,
    completedRounds: 4,
    participantName: 'Ana Rojas',
    createdAt: showcasePlayerStatistics.history[1].createdAt,
    deck: showcaseProfileDecks[1],
    deckLocked: true,
  },
  result: showcasePlayerStatistics.history[1],
};
