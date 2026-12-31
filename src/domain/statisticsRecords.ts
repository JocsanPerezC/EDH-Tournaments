import { playerCommander } from '@/domain/commanders';
import type { Player, ResultOutcome } from '@/domain/types';

export interface PlayerHighlight {
  players: Player[];
  value: number;
}

export interface TableSeat {
  player: Player;
  points: number;
  kills: number;
  /** Falta en mesas antiguas que solo guardaron puntos. */
  outcome?: ResultOutcome;
}

export interface TableStatistic {
  roundNumber: number;
  tableNumber: number;
  players: Player[];
  /** Resultado de cada asiento, de mayor a menor puntaje. */
  seats: TableSeat[];
  pointDifference: number;
  kills: number;
}

export interface TableHighlight {
  tables: TableStatistic[];
  value: number;
}

export interface RivalryHighlight {
  pairs: Array<[Player, Player]>;
  value: number;
}

export interface ConsistencyHighlight extends PlayerHighlight {
  scores: number[];
}

export interface BestRoundHighlight extends PlayerHighlight {
  rounds: number[];
}

/** Ganadores de la mesa que terminó más rápido; `value` es la duración en segundos. */
export interface FastestWinHighlight extends PlayerHighlight {
  tables: Array<{ roundNumber: number; tableNumber: number }>;
}

export interface TournamentStatistics {
  completedRounds: number;
  /** Mesas libres: `completedRounds` son mesas y no hay asistencia ni remontadas. */
  freeTables?: boolean;
  hunter: PlayerHighlight;
  firstBlood: PlayerHighlight;
  unstoppable: PlayerHighlight;
  perfectAttendance: PlayerHighlight;
  rivals: RivalryHighlight;
  closestTable: TableHighlight;
  comeback: PlayerHighlight;
  drawRoyalty: PlayerHighlight;
  bestRound: BestRoundHighlight;
  bloodiestTable: TableHighlight;
  punchingBag: PlayerHighlight;
  losingStreak: PlayerHighlight;
  constant: ConsistencyHighlight;
  tableHead: PlayerHighlight;
  fastestWin: FastestWinHighlight;
  /** Quien más récords destacados acumula; desempata la clasificación. */
  figure?: { player: Player; titles: RecordKey[]; wins: number; draws: number; losses: number };
}

export type RecordKey =
  | 'hunter'
  | 'firstBlood'
  | 'unstoppable'
  | 'perfectAttendance'
  | 'rivals'
  | 'closestTable'
  | 'comeback'
  | 'drawRoyalty'
  | 'bestRound'
  | 'bloodiestTable'
  | 'punchingBag'
  | 'losingStreak'
  | 'constant'
  | 'tableHead'
  | 'fastestWin';

/** Orden de lectura de los récords: primero los de mérito, al final los de mala suerte. */
export const RECORD_ORDER: RecordKey[] = [
  'hunter',
  'firstBlood',
  'tableHead',
  'unstoppable',
  'bestRound',
  'fastestWin',
  'comeback',
  'constant',
  'drawRoyalty',
  'perfectAttendance',
  'rivals',
  'punchingBag',
  'losingStreak',
  'closestTable',
  'bloodiestTable',
];

/** Los que comparan rondas: en mesas libres no se muestran. */
export const ROUND_RECORDS: RecordKey[] = ['comeback', 'perfectAttendance'];

export const TABLE_RECORDS: RecordKey[] = ['closestTable', 'bloodiestTable'];

/** Con más dueños que esto, el récord no destaca a nadie y queda "sin dueño". */
export const MAX_RECORD_HOLDERS = 2;

// Valor mínimo para que un récord sea noticia (1 kill o 1 victoria no lo es).
const MIN_RECORD_VALUE: Partial<Record<RecordKey, number>> = {
  hunter: 2,
  unstoppable: 2,
  perfectAttendance: 2,
  drawRoyalty: 2,
  tableHead: 2,
  punchingBag: 2,
  losingStreak: 2,
};

export const POSITIVE_RECORDS: RecordKey[] = [
  'hunter',
  'firstBlood',
  'tableHead',
  'unstoppable',
  'bestRound',
  'fastestWin',
  'comeback',
  'constant',
];

export type RecordStatus = 'notable' | 'empty' | 'crowded';

export function recordHolders(statistics: TournamentStatistics, key: RecordKey): number {
  const record = statistics[key];
  if ('tables' in record) return record.tables.length;
  if ('pairs' in record) return record.pairs.length;
  return record.players.length;
}

/** Dice si un récord tiene un dueño claro, si aún no tiene datos o si lo comparten demasiados. */
export function recordStatus(statistics: TournamentStatistics, key: RecordKey): RecordStatus {
  const holders = recordHolders(statistics, key);
  if (!holders || statistics[key].value < (MIN_RECORD_VALUE[key] ?? 0)) return 'empty';
  // La asistencia perfecta es un récord grupal: no importa cuántos la compartan.
  if (key !== 'perfectAttendance' && holders > MAX_RECORD_HOLDERS) return 'crowded';
  return 'notable';
}

/** Récords que pueden ir en grande, por interés; nunca los de mala suerte. */
const FEATURED_RECORDS: RecordKey[] = [
  'fastestWin',
  'comeback',
  'hunter',
  'firstBlood',
  'tableHead',
  'unstoppable',
  'drawRoyalty',
  'bestRound',
  'constant',
];
const MAX_FEATURED = 3;

/** Quienes tienen un récord de jugador; en rivales, todas las parejas. */
export function recordPlayers(statistics: TournamentStatistics, key: RecordKey): Player[] {
  const record = statistics[key];
  if ('pairs' in record) return record.pairs.flat();
  return 'players' in record ? record.players : [];
}

/**
 * Reparte los récords de jugador ya destacables (`keys`, en orden de lectura). Los que son solo
 * de la figura van en su carta; hasta tres van en grande, primero los que tienen arte que aún no
 * salió, y el resto queda en notas pequeñas. Sin figura, todos son notas.
 */
export function recordLayout(statistics: TournamentStatistics, keys: RecordKey[]) {
  const { figure } = statistics;
  if (!figure) return { featured: [], others: keys };
  const loose = keys.filter(
    (key) => !figure.titles.includes(key) || recordPlayers(statistics, key).length > 1,
  );
  const candidates = FEATURED_RECORDS.filter((key) => loose.includes(key));
  const seen = new Set([playerCommander(figure.player)?.image]);
  const fresh = candidates.filter((key) => {
    const image = recordPlayers(statistics, key)
      .map((player) => playerCommander(player)?.image)
      .find((art) => art && !seen.has(art));
    if (image) seen.add(image);
    return Boolean(image);
  });
  const chosen = new Set([...new Set([...fresh, ...candidates])].slice(0, MAX_FEATURED));
  const featured = candidates.filter((key) => chosen.has(key));
  return { featured, others: loose.filter((key) => !chosen.has(key)) };
}
