import { describe, expect, it } from 'vitest';
import { accessColumns } from '@/features/admin/accessPeriods';

const since = '2026-01-01T00:00:00+00:00';

describe('accessColumns', () => {
  it('muestra cada día, también los que no tienen accesos', () => {
    const columns = accessColumns(since, 7, [{ day: '2026-01-03', count: 4 }]);
    expect(columns.map((column) => column.count)).toEqual([0, 0, 4, 0, 0, 0, 0]);
  });

  it('agrupa por semana los periodos largos sin perder accesos', () => {
    const columns = accessColumns(since, 364, [
      { day: '2026-01-01', count: 1 },
      { day: '2026-01-07', count: 2 },
      { day: '2026-01-08', count: 5 },
      { day: '2026-12-30', count: 3 },
    ]);
    expect(columns).toHaveLength(52);
    expect(columns.slice(0, 2).map((column) => column.count)).toEqual([3, 5]);
    expect(columns.at(-1)).toMatchObject({ count: 3 });
    expect(columns[1].date.toISOString().slice(0, 10)).toBe('2026-01-08');
  });
});
