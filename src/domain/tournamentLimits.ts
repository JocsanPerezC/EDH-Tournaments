import type { Tournament } from '@/domain/types';

/** Los mismos topes que revisa la base (20270126120000_limites.sql). */
export const maxTournamentsPerOrganizer = 50;
export const maxRounds = 12;
export const maxVenuesPerOrganizer = 10;
export const maxDecksPerPlayer = 20;

/** Desde aquí se avisa que queda poco espacio. */
export const tournamentsWarning = 45;

/** Los torneos que cuentan para el máximo: también los terminados, no las fechas de un evento. */
export const standaloneCount = (tournaments: Tournament[], ownerId?: string) =>
  tournaments.filter((item) => item.ownerId === ownerId && !item.eventId).length;
