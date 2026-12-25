import { describe, expect, it } from 'vitest';
import { eventStandings, pointsGrid } from '@/domain/eventStandings';
import { visibleDates } from '@/features/events/pointsImage';
import { showcaseLeague } from '@/features/showcase/fixtures/events';

const results = eventStandings(showcaseLeague);

describe('pointsGrid', () => {
  it('distingue faltar a una fecha de una fecha sin jugar y suma el total', () => {
    const { dates, rows } = pointsGrid(results, 8);
    expect(dates.map((date) => date.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const { cells, total } of rows) {
      expect(cells.slice(4)).toEqual([undefined, undefined, undefined, undefined]);
      expect(cells.slice(0, 4)).not.toContain(undefined);
      expect(cells.reduce((sum, cell) => sum + (cell?.value ?? 0), 0)).toBe(total);
    }
    expect(rows.flatMap((row) => row.cells)).toContain(null);
  });
});

describe('visibleDates', () => {
  const numbers = (played: number, target: number) => {
    const dates = Array.from({ length: target }, (_, index) => ({
      number: index + 1,
      tournament: index < played ? showcaseLeague[0] : undefined,
    }));
    return visibleDates({ dates, rows: [] }).dates.map((date) => date.number);
  };
  it('muestra hasta 12 fechas y nunca deja fuera la última jugada', () => {
    expect(numbers(3, 8)).toHaveLength(8);
    expect([numbers(3, 30)[0], numbers(3, 30).at(-1)]).toEqual([1, 12]);
    expect([numbers(15, 30)[0], numbers(15, 30).at(-1)]).toEqual([4, 15]);
  });
});
