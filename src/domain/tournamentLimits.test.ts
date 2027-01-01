import { describe, expect, it } from 'vitest';
import { standaloneCount } from '@/domain/tournamentLimits';
import { validRounds } from '@/domain/tournamentSetup';
import type { Tournament } from '@/domain/types';

describe('Límites', () => {
  it('cuentan los torneos sueltos de la cuenta, también los terminados', () => {
    const items = [
      { ownerId: 'a', status: 'activo' },
      { ownerId: 'a', status: 'finalizado' },
      { ownerId: 'a', status: 'activo', eventId: 'liga' },
      { ownerId: 'b', status: 'activo' },
    ] as Tournament[];
    expect(standaloneCount(items, 'a')).toBe(2);
  });

  it('12 rondas como máximo, salvo las que ya tenía', () => {
    expect([0, 1, 12, 13, 2.5].map((rounds) => validRounds(rounds))).toEqual([
      false,
      true,
      true,
      false,
      false,
    ]);
    expect(validRounds(15, 15)).toBe(true);
    expect(validRounds(14, 15)).toBe(false);
  });
});
