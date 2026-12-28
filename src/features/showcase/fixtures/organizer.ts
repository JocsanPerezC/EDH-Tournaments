import type { PlayerDeck, Pod, Tournament } from '@/domain/types';
import { tournamentStatistics } from '@/domain/statistics';
import { winMethodStatistics } from '@/domain/winMethodStatistics';
import type { WinMethod } from '@/domain/winMethods';
import { roundCompleted, showcaseTournament } from '@/features/showcase/fixtures/tournaments';

const deck = (commander: string, colors: string, art: string): PlayerDeck => ({
  name: commander,
  url: '',
  commander,
  commanderImage: `https://cards.scryfall.io/art_crop/front/${art}`,
  colors,
});

const atraxa = deck(
  "Atraxa, Praetors' Voice",
  'WUBG',
  'd/0/d0d33d52-3d28-4635-b985-51e126289259.jpg?1783930136',
);
const krenko = deck(
  'Krenko, Mob Boss',
  'R',
  '8/2/824b2d73-2151-4e5e-9f05-8f63e2bdcaa9.jpg?1783909065',
);
const urDragon = deck(
  'The Ur-Dragon',
  'WUBRG',
  '1/0/10d42b35-844f-4a64-9981-c6118d45e826.jpg?1783915607',
);
const meren = deck(
  'Meren of Clan Nel Toth',
  'BG',
  '5/0/508b1442-bf2c-4ad6-9bcf-bd894e081ab6.jpg?1783907026',
);
const kinnan = deck(
  'Kinnan, Bonder Prodigy',
  'UG',
  '6/3/63cda4a0-0dff-4edb-ae67-a2b7e2971350.jpg?1783931023',
);
const yuriko = deck(
  "Yuriko, the Tiger's Shadow",
  'UB',
  'f/e/fe9be3e0-076c-4703-9750-2a6b0a178bc9.jpg?1791803568',
);

/** Por orden de inscripción; el tercero y los últimos no eligen mazo (salen con el reverso). */
const showcaseDecks = [atraxa, meren, undefined, urDragon, krenko, kinnan];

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

/** Jugadores con mazo, para las estadísticas por comandante. */
export const withDecks = (tournament: Tournament, decks = showcaseDecks): Tournament => ({
  ...tournament,
  players: tournament.players.map((player, index) => ({ ...player, deck: decks[index] })),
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
    // Aquí Ana y Elena cambian de comandante.
    withDecks(
      {
        ...showcaseTournament,
        id: 'tournament-modern',
        name: 'Modern Night',
        format: 'Modern',
        status: 'finalizado',
      },
      [yuriko, meren, undefined, urDragon, kinnan, krenko],
    ),
  ),
];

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

export const showcaseFullStatistics = tournamentStatistics(withDecks(showcaseFullTournament));

export const showcaseWinMethodStatistics = winMethodStatistics(showcaseFullTournament);

export const showcaseEmptyStatistics = tournamentStatistics({ ...showcaseTournament, rounds: [] });
