import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PodCard } from '@/components/tournament/PodCard';
import type { TableReport } from '@/domain/tableReport';
import type { Pod } from '@/domain/types';
import i18n from '@/i18n';
import { TournamentContext } from '@/state/TournamentContext';
import type { PodSaveState, TournamentStore } from '@/state/tournamentStore';

vi.mock('@/lib/supabase/client', () => ({
  supabaseConfigured: true,
  loadSupabase: async () => null,
  hasStoredSession: () => false,
}));

const t = (key: string, options = {}) => i18n.t(`app.tournament.${key}`, options);
const empty: Pod = { id: 'pod', number: 1, playerIds: ['a', 'b', 'c'] };
const names = { a: 'Ana', b: 'Bruno', c: 'Carla' };
const results = (winner: string) =>
  empty.playerIds.map((playerId) => ({
    playerId,
    points: playerId === winner ? 3 : 1,
    kills: playerId === winner ? 2 : 0,
    firstBlood: playerId === winner,
    outcome: playerId === winner ? ('win' as const) : ('loss' as const),
    winMethod: playerId === winner ? ('combo' as const) : undefined,
  }));
const report: TableReport = {
  podId: 'pod',
  reporter: 'Bruno',
  results: results('a'),
  finishedAt: '2026-12-28T20:30:00.000Z',
  reportedAt: '2026-12-28T20:30:05.123456+00:00',
  corrected: false,
  status: 'pending',
};

let pod: Pod;
let state: PodSaveState | undefined;
const onReview = vi.fn();
// Como el estado real: la mesa cambia y queda «guardando» en el mismo paso.
const savePod = vi.fn((_id: string, _round: string, _pod: string, next: Pod) => {
  pod = next;
  state = 'saving';
  return 'Guardado';
});
const card = (sent: TableReport | undefined = report) => (
  <TournamentContext.Provider
    value={{ savePod, podSaveState: () => state } as unknown as TournamentStore}
  >
    <PodCard
      tournamentId="t"
      roundId="r"
      pod={pod}
      names={names}
      readOnly={false}
      editable
      roundStartedAt="2026-12-28T20:00:00.000Z"
      tracksFirstBlood
      winMethods={['combat', 'combo']}
      report={sent}
      onReview={onReview}
    />
  </TournamentContext.Provider>
);
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const saveForm = () => screen.queryByRole('button', { name: t('saveTable', { number: 1 }) });

beforeEach(() => {
  pod = empty;
  state = undefined;
  vi.clearAllMocks();
});

describe('PodCard con un resultado enviado por la mesa', () => {
  it('lo muestra completo y se confirma de un toque', () => {
    const view = render(card());
    expect(screen.getByText(t('tableReport.waiting'))).toBeInTheDocument();
    expect(screen.getByText('Bruno', { selector: '.pod-report__by strong' })).toBeInTheDocument();
    expect(screen.getByText(/30:00/)).toBeInTheDocument();
    const rows = screen.getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Ana');
    expect(within(rows[0]).getByLabelText(i18n.t('app.common.firstBlood'))).toBeInTheDocument();
    expect(saveForm()).toBeNull();

    press(t('tableReport.confirm'));
    expect(savePod).toHaveBeenCalledTimes(1);
    expect(pod).toMatchObject({ finishedAt: report.finishedAt, results: results('a') });
    view.rerender(card());
    // Todavía no está en la base: no se marca como usado.
    expect(onReview).not.toHaveBeenCalled();
    state = undefined;
    view.rerender(card());
    expect(onReview).toHaveBeenCalledExactlyOnceWith(report, 'used');
    expect(screen.getByText(t('saveStatus.saved'))).toBeInTheDocument();
  });

  it('si falla al guardar, se reintenta sin perder lo enviado', () => {
    const view = render(card());
    press(t('tableReport.confirm'));
    view.rerender(card());
    state = 'failed';
    view.rerender(card());
    press(t('saveStatus.retry'));
    expect(savePod).toHaveBeenCalledTimes(2);
    expect(pod.results).toEqual(results('a'));
    expect(pod.finishedAt).toBe(report.finishedAt);
    view.rerender(card());
    state = undefined;
    view.rerender(card());
    expect(onReview).toHaveBeenCalledExactlyOnceWith(report, 'used');
  });

  it('corregir abre la mesa ya llena', () => {
    const view = render(card());
    press(t('editPod'));
    expect(screen.getByRole('radio', { name: 'Ana' })).toBeChecked();
    fireEvent.change(screen.getByLabelText(t('pointsFor', { player: 'Bruno' })), {
      target: { value: '2' },
    });
    press(t('saveTable', { number: 1 }));
    expect(pod.results?.find((result) => result.playerId === 'b')?.points).toBe(2);
    expect(pod.results?.find((result) => result.playerId === 'a')).toEqual(results('a')[0]);
    view.rerender(card());
    state = undefined;
    view.rerender(card());
    expect(onReview).toHaveBeenCalledExactlyOnceWith(report, 'used');
  });

  it('descartar está en el menú de la mesa', () => {
    render(card());
    press(t('tableOptions', { number: 1 }));
    press(t('tableReport.discard'));
    expect(onReview).toHaveBeenCalledExactlyOnceWith(report, 'discarded');
    expect(savePod).not.toHaveBeenCalled();
  });

  it('no tapa lo que ya se estaba escribiendo', () => {
    const view = render(card({ ...report, status: 'used' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Carla' }));
    view.rerender(card());
    expect(screen.getByRole('radio', { name: 'Carla' })).toBeChecked();
    expect(screen.getByText(t('tableReport.arrived'))).toBeInTheDocument();
    press(t('tableReport.open'));
    expect(screen.getByRole('button', { name: t('tableReport.confirm') })).toBeInTheDocument();
  });

  it('con la mesa guardada, avisa solo si llega otro resultado', () => {
    pod = { ...empty, finishedAt: report.finishedAt, results: results('a') };
    const view = render(card());
    expect(screen.queryByText(t('tableReport.different'))).toBeNull();
    view.rerender(card({ ...report, results: results('b'), corrected: true }));
    expect(screen.getByText(t('saveStatus.saved'))).toBeInTheDocument();
    expect(screen.getByText(t('tableReport.different'))).toBeInTheDocument();
    press(t('tableReport.open'));
    press(t('tableReport.confirm'));
    expect(pod.results).toEqual(results('b'));
  });
});
