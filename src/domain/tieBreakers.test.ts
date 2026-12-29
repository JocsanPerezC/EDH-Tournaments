import { describe, expect, it } from 'vitest';
import {
  activeTieBreakers,
  cleanTieBreakers,
  isDefaultTieBreakers,
  NEW_TIE_BREAKERS,
  moveTieBreaker,
} from '@/domain/tieBreakers';

describe('orden de desempate', () => {
  it('sin lista usa el orden de siempre y descarta lo repetido o desconocido', () => {
    expect(cleanTieBreakers()).toEqual(['kills', 'opponents']);
    expect(cleanTieBreakers([])).toEqual([]);
    expect(cleanTieBreakers(['time', 'otro', 'time', 'kills'])).toEqual(['time', 'kills']);
    expect(isDefaultTieBreakers(['kills', 'opponents'])).toBe(true);
    expect(isDefaultTieBreakers(['opponents', 'kills'])).toBe(false);
  });

  it('kills y primera sangre solo cuentan si se anotan', () => {
    expect(activeTieBreakers({ tracksKills: false, tieBreakers: NEW_TIE_BREAKERS })).toEqual([
      'time',
    ]);
    const tieBreakers = cleanTieBreakers(['firstBlood', 'kills', 'time']);
    expect(activeTieBreakers({ tracksKills: false, tieBreakers })).toEqual(['time']);
    expect(activeTieBreakers({ tracksFirstBlood: true, tieBreakers })).toEqual(tieBreakers);
  });

  it('mueve entre los visibles y deja en su lugar a los que no se anotan', () => {
    const values = cleanTieBreakers(['opponents', 'kills', 'time']);
    expect(moveTieBreaker(values, ['opponents', 'time'], 'time', -1)).toEqual([
      'time',
      'kills',
      'opponents',
    ]);
    expect(moveTieBreaker(values, ['opponents', 'time'], 'time', 1)).toEqual(values);
  });
});
