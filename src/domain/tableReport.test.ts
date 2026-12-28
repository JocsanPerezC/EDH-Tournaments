import { describe, expect, it } from 'vitest';
import { reportState, reportedPod, type TableReport } from '@/domain/tableReport';
import type { Pod, Result } from '@/domain/types';

const results = (winner: string, extra: Partial<Result> = {}): Result[] =>
  ['a', 'b', 'c'].map((playerId) => ({
    playerId,
    points: playerId === winner ? 3 : 1,
    kills: playerId === winner ? 2 : 0,
    outcome: playerId === winner ? 'win' : 'loss',
    ...extra,
  }));
const pod: Pod = { id: 'pod', number: 1, playerIds: ['c', 'a', 'b'] };
const report: TableReport = {
  podId: 'pod',
  results: results('a'),
  finishedAt: '2026-12-28T20:00:00Z',
  reportedAt: '2026-12-28T20:00:05Z',
  corrected: false,
  status: 'pending',
};

describe('reportState', () => {
  it('espera confirmación mientras la mesa no esté completa', () => {
    expect(reportState({}, pod, undefined)).toBeUndefined();
    expect(reportState({}, pod, report)).toBe('waiting');
    expect(reportState({}, { ...pod, results: results('a', { outcome: undefined }) }, report)).toBe(
      'waiting',
    );
  });

  it('con la mesa guardada, solo avisa si es distinto en algo que el torneo registra', () => {
    const saved = { ...pod, results: results('a') };
    expect(reportState({}, saved, report)).toBeUndefined();
    expect(reportState({}, { ...pod, results: results('b') }, report)).toBe('different');
    const kills = { ...pod, results: results('a', { kills: 0 }) };
    expect(reportState({}, kills, report)).toBe('different');
    expect(reportState({ tracksKills: false }, kills, report)).toBeUndefined();
    const blood = { ...report, results: results('a', { firstBlood: true }) };
    expect(reportState({}, saved, blood)).toBeUndefined();
    expect(reportState({ tracksFirstBlood: true }, saved, blood)).toBe('different');
    const combo = { ...report, results: results('a', { winMethod: 'combo' }) };
    expect(reportState({}, saved, combo)).toBeUndefined();
    expect(reportState({ tracksWinMethod: true }, saved, combo)).toBe('different');
  });

  it('no dice nada de un envío ya usado ni de otra lista de jugadores', () => {
    expect(reportState({}, pod, { ...report, status: 'used' })).toBeUndefined();
    expect(reportState({}, { ...pod, playerIds: ['a', 'b', 'd'] }, report)).toBeUndefined();
    expect(reportState({}, { ...pod, playerIds: ['a', 'b'] }, report)).toBeUndefined();
  });
});

it('reportedPod respeta el orden de la mesa y trae su hora', () => {
  const next = reportedPod(pod, report);
  expect(next.results?.map((result) => result.playerId)).toEqual(['c', 'a', 'b']);
  expect(next.finishedAt).toBe(report.finishedAt);
});
