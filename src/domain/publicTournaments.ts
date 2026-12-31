import type { Tournament } from '@/domain/types';
import type { Venue } from '@/domain/venues';

/** Torneo suelto que su organizador publicó en Explorar. */
export type PublicTournament = Pick<
  Tournament,
  | 'id'
  | 'name'
  | 'format'
  | 'publicSlug'
  | 'createdAt'
  | 'plannedRounds'
  | 'freeTables'
  | 'maxPlayers'
  | 'maxBracket'
  | 'imageUrl'
> & {
  /** Inscripciones activas y rondas creadas. */
  players: number;
  rounds: number;
  /** Su sede, solo si es pública. */
  place: Venue | null;
};
