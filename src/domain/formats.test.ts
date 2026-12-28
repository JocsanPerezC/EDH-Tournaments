import { describe, expect, it } from 'vitest';
import { knownFormat, winnerCounts } from '@/domain/formats';

describe('Formatos', () => {
  it('reconoce los de la lista aunque se hayan escrito distinto y conserva los demás', () => {
    expect(knownFormat(' cedh ')).toBe('cEDH');
    expect(knownFormat('COMMANDER')).toBe('Commander');
    expect(knownFormat('planechase')).toBe('Planechase');
    expect(knownFormat('Pauper Commander')).toBe('Pauper Commander');
  });

  it('dice cuántas personas pueden ganar una mesa', () => {
    expect(winnerCounts('Commander', 4)).toEqual([1]);
    expect([3, 4, 5].map((players) => winnerCounts('dual commander', players))).toEqual([
      [1],
      [2],
      [1],
    ]);
    expect(winnerCounts('Archenemy', 4)).toEqual([1, 3]);
    expect(winnerCounts('Archenemy', 5)).toEqual([1, 4]);
    expect(['Planechase', 'Bounty'].map((format) => winnerCounts(format, 4))).toEqual([[1], [1]]);
  });
});
