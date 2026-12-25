import i18n from '@/i18n';

/** Lee un filtro de la URL; si el valor no es válido, usa el de por defecto. */
export const pick = <T extends string>(value: string, options: readonly T[], fallback: T) =>
  options.includes(value as T) ? (value as T) : fallback;

/** «12 en total» o «3 de 12» cuando hay filtros puestos. */
export const shownOfTotal = (shown: number, total: number) =>
  shown === total
    ? i18n.t('app.admin.total', { count: total })
    : i18n.t('app.admin.shownOfTotal', { shown, total });
