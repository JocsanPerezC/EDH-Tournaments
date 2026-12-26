import type { DayCount } from '@/data/adminActivityRepository';

const DAY = 24 * 60 * 60 * 1000;

/** Días de cada periodo de Accesos. Los largos son semanas completas: 26 y 52. */
export const ACCESS_PERIODS = [7, 30, 90, 182, 364] as const;
/** Los intentos fallidos se borran a los 90 días: en un periodo más largo saldrían incompletos. */
export const FAILED_LOGIN_DAYS = 90;
/** Con más días las columnas no caben: se agrupan por semana. */
export const columnDays = (days: number) => (days > 90 ? 7 : 1);

/** Una columna por día o semana del periodo, con 0 donde la base no trae registros. */
export function accessColumns(since: string, days: number, counts: DayCount[]) {
  const byDay = new Map(counts.map((count) => [count.day, count.count]));
  const step = columnDays(days);
  const start = new Date(since).getTime();
  return Array.from({ length: Math.ceil(days / step) }, (_, column) => {
    const dates = Array.from(
      { length: step },
      (_, day) => new Date(start + (column * step + day) * DAY),
    );
    return {
      date: dates[0],
      count: dates.reduce(
        (sum, date) => sum + (byDay.get(date.toISOString().slice(0, 10)) ?? 0),
        0,
      ),
    };
  });
}
