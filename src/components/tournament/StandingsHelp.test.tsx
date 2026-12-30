import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeAll, expect, it } from 'vitest';
import { StandingsHelp } from '@/components/tournament/StandingsHelp';
import i18n from '@/i18n';

beforeAll(() => i18n.changeLanguage('es'));

const openHelp = () => {
  fireEvent.click(screen.getByRole('button', { name: '¿Qué significan estos datos?' }));
  return within(screen.getByRole('dialog'));
};

it('abre en una ventana los datos y cómo se ordena, y se cierra', () => {
  render(<StandingsHelp rules={{}} />);
  const dialog = openHelp();
  expect(dialog.getByText('Win rate')).toBeInTheDocument();
  expect(dialog.getByRole('heading', { name: 'Cómo se calcula la clasificación' })).toBeVisible();
  fireEvent.click(dialog.getByRole('button', { name: 'Entendido' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('sin reglas no repite el orden, que ya está en el menú de la pantalla', () => {
  render(<StandingsHelp />);
  expect(openHelp().queryByRole('list')).not.toBeInTheDocument();
});
