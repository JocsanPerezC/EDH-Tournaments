import { describe, expect, it } from 'vitest';
import { findTables } from '@/domain/findTable';
import type { Round } from '@/domain/types';

const names = { a: 'Ana Rojas', b: 'Bruno', c: 'Inés Solís', d: 'Anabel' };
const round: Round = {
  id: 'r',
  number: 1,
  status: 'activa',
  seed: 1,
  pods: [
    { id: 'p1', number: 1, playerIds: ['a', 'b'] },
    { id: 'p2', number: 2, playerIds: ['c', 'd'] },
  ],
};
const found = (query: string) =>
  findTables(round, names, query).map(({ pod, playerIds }) => [pod.number, playerIds]);

describe('findTables', () => {
  it('encuentra por una parte del nombre, sin mayúsculas ni tildes', () => {
    expect(found(' ines ')).toEqual([[2, ['c']]]);
    expect(found('SOLIS')).toEqual([[2, ['c']]]);
  });

  it('da todas las mesas que coinciden', () => {
    expect(found('ana')).toEqual([
      [1, ['a']],
      [2, ['d']],
    ]);
  });

  it('no busca con menos de dos letras ni inventa resultados', () => {
    expect(found('a')).toEqual([]);
    expect(found('zoe')).toEqual([]);
  });
});
