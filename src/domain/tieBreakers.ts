import type { Tournament } from '@/domain/types';

/**
 * Criterios que se pueden elegir y ordenar para desempatar, después de puntos, récord y win rate.
 * Coinciden con la restricción de `tie_breakers` y con `event_internal.tie_key` en la base.
 */
export const TIE_BREAKERS = ['kills', 'opponents', 'time', 'firstBlood'] as const;
export type TieBreaker = (typeof TIE_BREAKERS)[number];

/** El orden de siempre; también el de los torneos anteriores a esta opción. */
export const DEFAULT_TIE_BREAKERS: readonly TieBreaker[] = ['kills', 'opponents'];

/** Con lo que arranca un torneo o evento nuevo: primero el tiempo y, si se anotan, las kills. */
export const NEW_TIE_BREAKERS: readonly TieBreaker[] = ['time', 'kills'];

/** Criterios válidos y sin repetir, en el orden recibido. Sin lista, el orden de siempre. */
export function cleanTieBreakers(values?: readonly unknown[] | null): TieBreaker[] {
  if (!values) return [...DEFAULT_TIE_BREAKERS];
  return [...new Set(values)].filter((value): value is TieBreaker =>
    (TIE_BREAKERS as readonly unknown[]).includes(value),
  );
}

type Tracking = Pick<Tournament, 'tracksKills' | 'tracksFirstBlood'>;

/** Kills y primera sangre solo desempatan si el torneo las anota. */
export const isTracked = (item: TieBreaker, { tracksKills, tracksFirstBlood }: Tracking) =>
  item === 'kills'
    ? tracksKills !== false
    : item === 'firstBlood'
      ? tracksFirstBlood === true
      : true;

/** Los criterios que de verdad cuentan en un torneo, en su orden. */
export const activeTieBreakers = (tournament: Tracking & { tieBreakers?: readonly TieBreaker[] }) =>
  cleanTieBreakers(tournament.tieBreakers).filter((item) => isTracked(item, tournament));

export const isDefaultTieBreakers = (values: readonly TieBreaker[]) =>
  values.join() === DEFAULT_TIE_BREAKERS.join();

/**
 * Sube (-1) o baja (1) un criterio entre los que se ven. Los que no se anotan conservan su lugar en
 * la lista: al volver a anotarlos aparecen donde estaban.
 */
export function moveTieBreaker(
  values: readonly TieBreaker[],
  visible: readonly TieBreaker[],
  item: TieBreaker,
  step: -1 | 1,
): TieBreaker[] {
  const neighbor = visible[visible.indexOf(item) + step];
  if (!neighbor) return [...values];
  return values.map((value) => (value === item ? neighbor : value === neighbor ? item : value));
}
