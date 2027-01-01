import { describe, expect, it } from 'vitest';
import {
  drawOutcomes,
  lastOutcomePoints,
  suggestedOutcomePoints,
  maxKills,
  podEntryErrors,
  quickResult,
  toggleWinner,
} from '@/domain/podEntry';
import type { ResultOutcome, Tournament } from '@/domain/types';

const players = ['a', 'b', 'c', 'd'];

describe('podEntryErrors', () => {
  it('marca resultado, puntos y kills que faltan o no son válidos', () => {
    const errors = podEntryErrors(
      {
        a: { outcome: 'win', points: '3', kills: '2' },
        b: { points: '', kills: '0' },
        c: { outcome: 'loss', points: '-1', kills: '4' },
        d: { outcome: 'loss', points: '0', kills: '1.5' },
      },
      players,
      true,
    );
    expect(errors.a).toBeUndefined();
    expect(errors.b).toEqual({ outcome: 'outcomeRequired', points: 'pointsInvalid' });
    // En una mesa de 4, nadie puede eliminar a más de 3.
    expect(errors.c).toEqual({ points: 'pointsInvalid', kills: 'killsInvalid' });
    expect(errors.d).toEqual({ kills: 'killsInvalid' });
  });

  it('no revisa kills si el torneo no las registra', () => {
    expect(podEntryErrors({ a: { outcome: 'win', points: '3', kills: '' } }, ['a'], false)).toEqual(
      {},
    );
  });

  it('el máximo de kills es eliminar a todos los demás', () => {
    expect(maxKills(5)).toBe(4);
    expect(maxKills(3)).toBe(2);
  });
});

describe('¿Quién ganó?', () => {
  it('un ganador y el resto pierde; tocarlo otra vez lo quita', () => {
    const outcomes = toggleWinner(players, {}, 'b');
    expect(outcomes).toEqual({ a: 'loss', b: 'win', c: 'loss', d: 'loss' });
    expect(toggleWinner(players, outcomes, 'c')).toEqual({
      a: 'loss',
      b: 'loss',
      c: 'win',
      d: 'loss',
    });
    expect(toggleWinner(players, outcomes, 'b')).toEqual({});
  });

  it('reconoce la opción que describe los resultados elegidos', () => {
    expect(quickResult(players, toggleWinner(players, {}, 'c'))).toEqual(['c']);
    expect(quickResult(players, drawOutcomes(players))).toBe('draw');
    expect(quickResult(players, {})).toBeUndefined();
    expect(quickResult(players, { a: 'win', b: 'win', c: 'loss', d: 'loss' })).toBeUndefined();
    expect(quickResult(players, { a: 'win', b: 'draw', c: 'loss', d: 'loss' })).toBeUndefined();
  });

  it('en parejas ganan dos: el resto pierde al elegir a la segunda persona', () => {
    const first = toggleWinner(players, {}, 'a', [2]);
    expect(first).toEqual({ a: 'win' });
    expect(quickResult(players, first, [2])).toEqual(['a']);
    const pair = toggleWinner(players, first, 'c', [2]);
    expect(pair).toEqual({ a: 'win', b: 'loss', c: 'win', d: 'loss' });
    expect(quickResult(players, pair, [2])).toEqual(['a', 'c']);
    // Quitar a una deja a la otra; tocar a un perdedor empieza de nuevo.
    expect(toggleWinner(players, pair, 'a', [2])).toEqual({ c: 'win' });
    expect(toggleWinner(players, pair, 'b', [2])).toEqual({ b: 'win' });
  });

  it('en Archenemy gana uno o los otros tres', () => {
    const counts = [1, 3];
    const alone = toggleWinner(players, {}, 'a', counts);
    expect(alone).toEqual({ a: 'win', b: 'loss', c: 'loss', d: 'loss' });
    const two = toggleWinner(players, alone, 'b', counts);
    expect(two).toEqual({ a: 'win', b: 'win' });
    expect(quickResult(players, two, counts)).toEqual(['a', 'b']);
    const team = toggleWinner(players, two, 'c', counts);
    expect(team).toEqual({ a: 'win', b: 'win', c: 'win', d: 'loss' });
    expect(quickResult(players, team, counts)).toEqual(['a', 'b', 'c']);
    expect(toggleWinner(players, team, 'd', counts)).toEqual({
      a: 'loss',
      b: 'loss',
      c: 'loss',
      d: 'win',
    });
  });
});

describe('lastOutcomePoints', () => {
  const pod = (
    finishedAt: string | undefined,
    points: Record<string, [ResultOutcome, number]>,
  ) => ({
    id: `pod-${finishedAt}`,
    number: 1,
    playerIds: Object.keys(points),
    finishedAt,
    results: Object.entries(points).map(([playerId, [outcome, given]]) => ({
      playerId,
      outcome,
      points: given,
      kills: 0,
      firstBlood: false,
    })),
  });

  it('toma los de la última mesa guardada que tuvo cada resultado', () => {
    expect(
      lastOutcomePoints([
        pod('2026-12-29T20:30:00Z', { a: ['win', 5], b: ['loss', 1], c: ['loss', 1] }),
        pod('2026-12-29T20:10:00Z', { d: ['draw', 2], e: ['draw', 2], f: ['draw', 2] }),
        pod('2026-12-29T20:00:00Z', { g: ['win', 3], h: ['loss', 0], i: ['loss', 0] }),
      ]),
    ).toEqual({ win: 5, loss: 1, draw: 2 });
  });

  it('no copia si no todos recibieron lo mismo ni cuenta una mesa sin guardar', () => {
    expect(
      lastOutcomePoints([
        pod('2026-12-29T20:30:00Z', { a: ['win', 4], b: ['loss', 2], c: ['loss', 0] }),
        pod(undefined, { d: ['draw', 2], e: ['draw', 2], f: ['draw', 2] }),
      ]),
    ).toEqual({ win: 4 });
    expect(lastOutcomePoints([])).toEqual({});
  });
});

describe('suggestedOutcomePoints', () => {
  const tournament = (
    id: string,
    tables: { at: string; points: [ResultOutcome, number][] }[] = [],
    ownerId = 'ana',
  ) =>
    ({
      id,
      ownerId,
      rounds: tables.map(({ at, points }, index) => ({
        id: `${id}-${index}`,
        pods: [
          {
            id: `${id}-${index}-pod`,
            number: 1,
            playerIds: points.map((_, seat) => `${id}-${seat}`),
            finishedAt: at,
            results: points.map(([outcome, given], seat) => ({
              playerId: `${id}-${seat}`,
              outcome,
              points: given,
              kills: 0,
            })),
          },
        ],
      })),
    }) as unknown as Tournament;
  const won = (at: string, win: number, loss: number) => ({
    at,
    points: [
      ['win', win],
      ['loss', loss],
      ['loss', loss],
    ] as [ResultOutcome, number][],
  });
  const before = tournament('viejo', [won('2026-11-01T20:00:00Z', 3, 0)]);
  const last = tournament('anterior', [won('2026-12-01T20:00:00Z', 5, 1)]);

  it('la primera mesa empieza con los del último torneo de la cuenta', () => {
    const now = tournament('nuevo');
    expect(suggestedOutcomePoints(now, [before, last, now])).toEqual({ win: 5, loss: 1 });
  });

  it('no usa los de otra cuenta ni un descanso', () => {
    const now = tournament('nuevo');
    const other = tournament('ajeno', [won('2026-12-20T20:00:00Z', 9, 2)], 'beto');
    const rest = tournament('descanso', [
      {
        at: '2026-12-21T20:00:00Z',
        points: [
          ['win', 8],
          ['win', 8],
        ],
      },
    ]);
    expect(suggestedOutcomePoints(now, [now, last, other, rest])).toEqual({ win: 5, loss: 1 });
    expect(suggestedOutcomePoints(now, [now, other])).toEqual({});
  });

  it('mandan los de este torneo y, si usa otros puntos, no se mezclan', () => {
    const drawn = tournament('anterior', [
      won('2026-12-01T20:00:00Z', 5, 1),
      {
        at: '2026-12-01T21:00:00Z',
        points: [
          ['draw', 2],
          ['draw', 2],
          ['draw', 2],
        ],
      },
    ]);
    const same = tournament('igual', [won('2026-12-30T20:00:00Z', 5, 1)]);
    const changed = tournament('distinto', [won('2026-12-30T20:00:00Z', 10, 0)]);
    expect(suggestedOutcomePoints(same, [drawn, same])).toEqual({ win: 5, loss: 1, draw: 2 });
    expect(suggestedOutcomePoints(changed, [drawn, changed])).toEqual({ win: 10, loss: 0 });
  });
});
