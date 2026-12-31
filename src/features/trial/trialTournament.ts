import { makePairings } from '@/domain/pairing';
import { makePairTables, pairRoundError, pairsMode } from '@/domain/pairs';
import { standings } from '@/domain/scoring';
import { NEW_TIE_BREAKERS } from '@/domain/tieBreakers';
import { normalizeName, uid, type Tournament } from '@/domain/types';
import { WIN_METHODS } from '@/domain/winMethods';
import {
  atraxa,
  edgar,
  kinnan,
  krenko,
  meren,
  muldrotha,
  urDragon,
  yuriko,
} from '@/lib/decks/sampleCommanders';

/** Alcanza para entender la app, pero no para una noche de juego: para eso está la cuenta. */
export const TRIAL_LIMITS = { minPlayers: 3, players: 8, tables: 2, rounds: 2 };

const DECKS = [atraxa, krenko, urDragon, meren, kinnan, yuriko, edgar, muldrotha];

/** Los nombres escritos en un texto, uno por línea. */
export const namesFrom = (text: string) =>
  text
    .split('\n')
    .map((name) => name.trim())
    .filter(Boolean);

/** Por qué ese grupo no puede jugar la prueba; coincide con las claves de `landing.trial.group`. */
export function groupError(
  names: string[],
  format: string,
): 'tooFew' | 'tooMany' | 'repeated' | 'notEven' | undefined {
  if (names.length < TRIAL_LIMITS.minPlayers) return 'tooFew';
  if (names.length > TRIAL_LIMITS.players) return 'tooMany';
  if (new Set(names.map(normalizeName)).size < names.length) return 'repeated';
  if (pairsMode({ format }) && (names.length < 4 || names.length % 2)) return 'notEven';
  return undefined;
}

/** Agrega la siguiente ronda con sus mesas armadas. */
export function addRound(tournament: Tournament): Tournament {
  const seed = Math.floor(Math.random() * 2 ** 31);
  const points = Object.fromEntries(
    standings(tournament).map((row) => [row.player.id, row.points]),
  );
  const pods =
    pairsMode(tournament) && !pairRoundError(tournament)
      ? makePairTables(tournament, points, seed)
      : makePairings(tournament.players, tournament.rounds, points, seed, tournament.maxTables);
  return {
    ...tournament,
    rounds: [
      ...tournament.rounds,
      {
        id: uid(),
        number: tournament.rounds.length + 1,
        status: 'borrador',
        seed,
        pods: pods.map((playerIds, index) => ({ id: uid(), number: index + 1, playerIds })),
      },
    ],
  };
}

type Rules = Pick<
  Tournament,
  'format' | 'tracksKills' | 'tracksFirstBlood' | 'tracksWinMethod' | 'winMethods' | 'tieBreakers'
>;

/** Un torneo de prueba listo para jugar: cada quien con su comandante y la ronda 1 armada. */
export function createTrial(name: string, players: string[], rules?: Rules): Tournament {
  return addRound({
    id: uid(),
    ownerId: 'trial',
    name,
    format: rules?.format ?? 'Commander',
    information: '',
    plannedRounds: TRIAL_LIMITS.rounds,
    status: 'activo',
    isPublic: false,
    publicSlug: '',
    maxPlayers: TRIAL_LIMITS.players,
    maxTables: TRIAL_LIMITS.tables,
    tracksKills: rules?.tracksKills ?? true,
    tracksFirstBlood: rules?.tracksFirstBlood ?? false,
    tracksWinMethod: rules?.tracksWinMethod ?? false,
    winMethods: rules?.winMethods ?? [...WIN_METHODS],
    tieBreakers: rules?.tieBreakers ?? [...NEW_TIE_BREAKERS],
    players: players.map((player, index) => ({
      id: uid(),
      name: player,
      active: true,
      tieBreaker: index + 1,
      deck: DECKS[index % DECKS.length],
    })),
    rounds: [],
    createdAt: new Date().toISOString(),
  });
}
