import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TrialPage } from '@/features/trial/TrialPage';
import i18n from '@/i18n';

const t = (key: string, options: Record<string, unknown> = {}) => i18n.t(key, options);
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
/** Las secciones con candado agregan «necesita cuenta» a su nombre. */
const open = (tab: string) =>
  fireEvent.click(
    within(screen.getByRole('navigation')).getByRole('button', {
      name: new RegExp(t(`landing.trial.tabs.${tab}`)),
    }),
  );
const tables = () => screen.getAllByRole('heading', { level: 4 }).length;

/** Marca a la primera persona de cada mesa como ganadora y guarda. */
function playRound() {
  click(t('app.tournament.startRound'));
  for (let index = 0, count = tables(); index < count; index++) {
    // Una mesa guardada se pliega: la primera que queda abierta es la siguiente.
    const form = document.querySelector<HTMLFormElement>('form.pod-form')!;
    fireEvent.click(
      form.querySelector<HTMLInputElement>('input[type=radio], input[type=checkbox]')!,
    );
    fireEvent.submit(form);
  }
  click(t('app.tournament.endRound'));
}

describe('TrialPage', () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
    render(
      <MemoryRouter>
        <TrialPage />
      </MemoryRouter>,
    );
  });

  it('arranca con las mesas armadas y termina en quién ganó, con la invitación', () => {
    expect(
      screen.getByRole('heading', { level: 1, name: t('landing.trial.sampleName') }),
    ).toBeInTheDocument();
    expect(tables()).toBe(2);

    playRound();
    click(t('landing.trial.seeStandings'));
    expect(document.querySelectorAll('.standings-podium__place')).toHaveLength(3);
    // Sin corona hasta que se jueguen todas las rondas.
    expect(document.querySelector('.standings-podium__crown')).toBeNull();

    open('rounds');
    click(t('app.tournament.generateRound'));
    playRound();
    click(t('landing.trial.seeWinner'));
    expect(
      screen.getByRole('heading', { level: 3, name: t('landing.trial.finish.title') }),
    ).toBeInTheDocument();
    for (const link of screen.getAllByRole('link', { name: t('landing.trial.createAccountFree') }))
      expect(link).toHaveAttribute('href', '/register');
    click(t('landing.trial.finish.podium'));
    expect(document.querySelector('.standings-podium__crown')).not.toBeNull();
  });

  it('no termina la ronda si falta guardar mesas', () => {
    click(t('app.tournament.startRound'));
    click(t('app.tournament.endRound'));
    expect(screen.getByText(t('landing.trial.pendingTables', { count: 2 }))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: t('app.tournament.endRound') })).toBeInTheDocument();
  });

  it('empieza de nuevo con otro grupo, de 3 a 8 personas y sin repetir', () => {
    open('players');
    click(t('landing.trial.group.action'));
    const dialog = screen.getByRole('dialog');
    const names = within(dialog).getByRole('textbox');
    const send = (value: string) => {
      fireEvent.change(names, { target: { value } });
      fireEvent.submit(names.closest('form')!);
    };
    const limits = { min: 3, max: 8 };
    send('Uno\nDos');
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      t('landing.trial.group.tooFew', limits),
    );
    send('Uno\nDos\nuno');
    expect(within(dialog).getByRole('alert')).toHaveTextContent(t('landing.trial.group.repeated'));
    send('A\nB\nC\nD\nE\nF\nG\nH\nI');
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      t('landing.trial.group.tooMany', limits),
    );
    send('Uno\nDos\nTres\nCuatro\nCinco');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(tables()).toBe(1);
    expect(screen.getByText('Cinco')).toBeInTheDocument();
  });

  it('cambia un nombre desde el menú y rechaza uno repetido', () => {
    const [first, second] = t('landing.trial.samplePlayers').split('\n');
    open('players');
    click(t('app.common.optionsFor', { name: first }));
    click(t('app.common.edit'));
    const input = within(screen.getByRole('dialog')).getByRole('textbox');
    fireEvent.change(input, { target: { value: second } });
    fireEvent.submit(input.closest('form')!);
    expect(within(screen.getByRole('dialog')).getByRole('alert')).toHaveTextContent(
      t('app.tournament.errors.nameTaken'),
    );
    fireEvent.change(input, { target: { value: 'Zoe' } });
    fireEvent.submit(input.closest('form')!);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Zoe')).toBeInTheDocument();
  });

  it('muestra lo que pide cuenta con su invitación', () => {
    for (const tab of ['statistics', 'share']) {
      open(tab);
      expect(
        within(screen.getByRole('main')).getByRole('link', {
          name: t('landing.trial.createAccountFree'),
        }),
      ).toHaveAttribute('href', '/register');
    }
  });
});
