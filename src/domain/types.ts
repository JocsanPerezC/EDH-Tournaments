import type { TieBreaker } from '@/domain/tieBreakers';
import type { Bracket, RuleTag } from '@/domain/tournamentRules';
import type { WinMethod } from '@/domain/winMethods';

export type TournamentStatus = 'activo' | 'finalizado';
export type RoundStatus = 'borrador' | 'activa' | 'completada';
export type ResultOutcome = 'win' | 'loss' | 'draw';
/** "Foto" del mazo con el que un jugador se inscribió en un torneo. */
export interface PlayerDeck {
  name: string;
  url: string;
  commander?: string;
  commanderImage?: string;
  /** Identidad de color en orden WUBRG. */
  colors: string;
}
export interface Player {
  id: string;
  name: string;
  active: boolean;
  tieBreaker: number;
  profileId?: string;
  avatarUrl?: string;
  /** Con sesión, en la página del torneo: es una cuenta de jugador y su nombre abre su ficha. */
  hasAccount?: boolean;
  /** Mazo elegido por el jugador para este torneo (opcional). */
  deck?: PlayerDeck;
  /** Parejas fijas: lo comparten las dos personas (ver src/domain/pairs.ts). */
  pairId?: string;
}
export interface Result {
  playerId: string;
  points: number;
  kills: number;
  firstBlood?: boolean;
  outcome?: ResultOutcome;
  /** Cómo ganó, solo en el resultado del ganador y si el torneo registra la forma de victoria. */
  winMethod?: WinMethod;
}
export interface Pod {
  id: string;
  number: number;
  playerIds: string[];
  results?: Result[];
  notes?: string;
  /** Momento en que la mesa quedó con todos sus resultados; lo puede corregir el organizador. */
  finishedAt?: string;
}
export interface Round {
  id: string;
  number: number;
  status: RoundStatus;
  seed: number;
  startedAt?: string;
  endedAt?: string;
  pods: Pod[];
}
export interface Tournament {
  id: string;
  eventId?: string;
  eventDate?: string;
  eventStartsAt?: string;
  eventNumber?: number;
  /** En un torneo independiente se puede quitar la sede con null. */
  venueId?: string | null;
  /** Dónde se juega, para la página pública. Solo llega si la sede es pública. */
  venuePlace?: { name: string; canton: string; province: string; country?: string } | null;
  ownerId: string;
  name: string;
  format: string;
  information: string;
  plannedRounds: number;
  /** Sin rondas: cada mesa empieza y termina por su cuenta (ver src/domain/freeTables.ts). */
  freeTables?: boolean;
  /** Dual Commander con la misma pareja todo el torneo (ver src/domain/pairs.ts). */
  fixedPairs?: boolean;
  status: TournamentStatus;
  /** La página `/t/<publicSlug>` abre. No es lo que se ve como «Público»: eso es `isListed`. */
  isPublic: boolean;
  /** Sale en Explorar; solo torneos sueltos. Sin definir: la base aún no tiene la columna. */
  isListed?: boolean;
  publicSlug: string;
  maxPlayers: number;
  maxTables: number;
  /** Foto propia del torneo. */
  imageUrl?: string;
  /** Imagen de su evento, para cuando no tiene foto propia. */
  eventImageUrl?: string;
  /** Foto de los ganadores. Para mostrarla, `winnersImage`: solo cuenta con las rondas terminadas. */
  winnersImageUrl?: string;
  /** Enlace propio de Magic Companion. Sin definir: la base aún no tiene la columna. */
  companionUrl?: string;
  /** El de su evento, para cuando no tiene uno propio (`null` sin evento). Solo en las páginas públicas. */
  eventCompanionUrl?: string | null;
  /** Registra kills, que también pueden desempatar. */
  tracksKills?: boolean;
  /** Permite marcar una sola primera sangre por mesa. */
  tracksFirstBlood?: boolean;
  /** Registra cómo ganó el ganador de cada mesa. Sin definir: la base aún no tiene la columna. */
  tracksWinMethod?: boolean;
  /** Formas de victoria que se ofrecen en la mesa (al menos una). */
  winMethods?: WinMethod[];
  /**
   * Bracket máximo permitido (informativo). `null`: sin límite; sin definir: la base aún no
   * tiene la columna.
   */
  maxBracket?: Bracket | null;
  /**
   * Desempate elegido, en orden (`activeTieBreakers` dice cuáles cuentan). Sin definir: la base
   * aún no tiene la columna.
   */
  tieBreakers?: TieBreaker[];
  /** Etiquetas informativas (proxies, banlist, mulligan) de la página del torneo. */
  ruleTags?: RuleTag[];
  players: Player[];
  rounds: Round[];
  createdAt: string;
}
/** La foto propia o, si no tiene, la imagen de su evento. */
export const tournamentImage = (tournament: Tournament) =>
  tournament.imageUrl ?? tournament.eventImageUrl;
/** Ya hay ganadores: el torneo se finalizó o se terminaron todas sus rondas y solo falta cerrarlo. */
export const hasWinners = ({ status, rounds, plannedRounds }: Tournament) =>
  status === 'finalizado' ||
  (rounds.length > 0 &&
    rounds.length >= plannedRounds &&
    rounds.every((round) => round.status === 'completada'));
/** La foto de los ganadores. Si se reabre una ronda se conserva, pero no se muestra. */
export const winnersImage = (tournament: Tournament) =>
  hasWinners(tournament) ? tournament.winnersImageUrl : undefined;
export interface Standing {
  player: Player;
  /** Con parejas fijas, el puesto es de los dos: `player` y su pareja. */
  partner?: Player;
  rank: number;
  points: number;
  kills: number;
  firstBloods: number;
  roundsPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  opponentStrength: number;
  /** Duración promedio (ms) de las mesas que ganó con tiempo registrado. Desempata si el torneo lo eligió. */
  averageWinTime?: number;
}

export const uid = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
    return crypto.randomUUID();

  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function')
    crypto.getRandomValues(bytes);
  else
    for (let index = 0; index < bytes.length; index += 1)
      bytes[index] = Math.floor(Math.random() * 256);

  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  let value = '';
  for (const byte of bytes) value += byte.toString(16).padStart(2, '0');
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20)}`;
};
export const normalizeName = (name: string) => name.trim().toLocaleLowerCase();

/** ¿Ya tiene mesa en alguna ronda? Entonces no se puede eliminar, solo retirar. */
export const isInRound = (tournament: Tournament, playerId: string) =>
  tournament.rounds.some((round) => round.pods.some((pod) => pod.playerIds.includes(playerId)));
