import { maxRounds } from '@/domain/tournamentLimits';

export type TournamentSetup = {
  rounds: number;
  players: number;
  tables: number;
  /** Rondas ya guardadas: si pasaban del máximo de hoy, se conservan. */
  savedRounds?: number;
};

/** Si son las rondas que ya tenía, valen aunque pasen del máximo. */
export const validRounds = (rounds: number, saved?: number) =>
  Number.isInteger(rounds) && rounds >= 1 && (rounds <= maxRounds || rounds === saved);

export type TournamentSetupValidation =
  | { valid: false; reason: 'limits' | 'fewPlayers' | 'manyPlayers'; minimumTables?: number }
  | { valid: true; low: number; high: number };

/** Cantidad de mesas inicial que mantiene grupos de tres a cinco jugadores. */
export function automaticTableCount(players: number) {
  let tables = Math.ceil(players / 4);
  while (tables > 1 && players < 3 * tables) tables--;
  return tables;
}

/** Cuánta gente cabe en un torneo. */
export const validPlayerLimit = (players: number) =>
  Number.isInteger(players) && players >= 3 && players <= 256;

export function validateTournamentSetup({
  rounds,
  players,
  tables,
  savedRounds,
}: TournamentSetup): TournamentSetupValidation {
  if (
    !validRounds(rounds, savedRounds) ||
    !validPlayerLimit(players) ||
    !Number.isInteger(tables) ||
    tables < 1
  )
    return { valid: false, reason: 'limits' };
  if (players < 3 * tables) return { valid: false, reason: 'fewPlayers' };
  if (players > 5 * tables)
    return { valid: false, reason: 'manyPlayers', minimumTables: Math.ceil(players / 5) };
  return { valid: true, low: Math.floor(players / tables), high: Math.ceil(players / tables) };
}
