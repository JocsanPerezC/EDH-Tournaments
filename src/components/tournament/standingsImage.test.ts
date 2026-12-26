import { describe, expect, it } from 'vitest';
import { standingsLayout } from '@/components/tournament/standingsImage';
import type { Standing } from '@/domain/types';

const rows = (count: number) =>
  Array.from({ length: count }, (_, index) => ({ rank: index + 1 }) as Standing);

describe('standingsLayout', () => {
  it('pone tres en el podio, hasta 16 en total y cuenta a los demás', () => {
    const { podium, list, hidden } = standingsLayout(rows(20));
    expect(podium.map((row) => row.rank)).toEqual([1, 2, 3]);
    expect([list[0].rank, list.at(-1)?.rank, hidden]).toEqual([4, 16, 4]);
  });
  it('no deja a nadie fuera en un torneo pequeño', () => {
    expect(standingsLayout(rows(16)).hidden).toBe(0);
    expect(standingsLayout(rows(3))).toMatchObject({ list: [], hidden: 0 });
  });
});
