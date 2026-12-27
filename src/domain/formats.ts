import { plainText } from '@/domain/places';

/** Formatos que ofrece la app. Son nombres propios: se escriben igual en los dos idiomas. */
export const FORMATS = ['Commander', 'cEDH', 'Dual Commander', 'Archenemy', 'Oathbreaker'] as const;
export const DEFAULT_FORMAT: string = FORMATS[0];

/** El formato guardado, con la escritura de la lista si es uno de ellos («cedh» → «cEDH»). */
export const knownFormat = (value: string) =>
  FORMATS.find((format) => plainText(format) === plainText(value)) ?? value.trim();
