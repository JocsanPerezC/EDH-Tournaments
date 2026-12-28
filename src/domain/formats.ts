import { plainText } from '@/domain/places';

/**
 * Formatos que ofrece la app. Son nombres propios: se escriben igual en los dos idiomas. Life Counter
 * usa la misma lista (`src/domain/formats.ts` de ese repositorio) para preparar la mesa.
 */
export const FORMATS = [
  'Commander',
  'cEDH',
  'Dual Commander',
  'Archenemy',
  'Oathbreaker',
  'Planechase',
  'Bounty',
] as const;
export const DEFAULT_FORMAT: string = FORMATS[0];

/** El formato guardado, con la escritura de la lista si es uno de ellos («cedh» → «cEDH»). */
export const knownFormat = (value: string) =>
  FORMATS.find((format) => plainText(format) === plainText(value)) ?? value.trim();

/**
 * Cuántas personas pueden ganar una mesa, de menor a mayor. Dual Commander: una mesa de 4 son dos
 * parejas y ganan dos. Archenemy: gana uno contra todos, o todos contra uno. En lo demás, uno.
 */
export function winnerCounts(format: string, players: number): number[] {
  const name = knownFormat(format);
  if (name === 'Dual Commander' && players === 4) return [2];
  if (name === 'Archenemy' && players > 2) return [1, players - 1];
  return [1];
}
