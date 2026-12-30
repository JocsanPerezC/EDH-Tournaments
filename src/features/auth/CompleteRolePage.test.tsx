import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, expect, it, vi } from 'vitest';
import { CompleteRolePage } from '@/features/auth/CompleteRolePage';
import i18n from '@/i18n';

const auth = vi.hoisted(() => ({
  acceptLegalConsent: vi.fn().mockResolvedValue(undefined),
  completeRegistrationRole: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/state/AuthContext', () => ({
  useAuth: () => ({
    user: { app_metadata: { provider: 'google' }, user_metadata: { nickname: 'Anita' } },
    requiresLegalConsent: true,
    requiresRoleSelection: true,
    ...auth,
  }),
}));

beforeAll(() => i18n.changeLanguage('es'));

it('una cuenta nueva de Google elige su rol, acepta los términos y confirma su edad', async () => {
  render(
    <MemoryRouter>
      <CompleteRolePage />
    </MemoryRouter>,
  );
  const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Empezar' }));
  const [legal, age] = screen.getAllByRole('checkbox');
  const player = screen.getByRole('radio', { name: /Jugador/ });
  submit();
  // Ninguno viene elegido: el rol no se puede cambiar después.
  expect(player).toHaveFocus();
  expect(player).toHaveAccessibleDescription(/Elige si vas a jugar/);
  expect(legal).toHaveAccessibleDescription(/Debes aceptar los Términos/);
  expect(age).toHaveAccessibleDescription(/Confirma tu edad/);

  fireEvent.click(player);
  submit();
  expect(legal).toHaveFocus();

  fireEvent.click(legal);
  submit();
  expect(age).toHaveFocus();
  expect(auth.acceptLegalConsent).not.toHaveBeenCalled();

  fireEvent.click(age);
  submit();
  await waitFor(() => expect(auth.completeRegistrationRole).toHaveBeenCalledWith('player'));
  expect(auth.acceptLegalConsent).toHaveBeenCalledOnce();
});

it('con una invitación no pregunta el rol y la cuenta queda de jugador', async () => {
  auth.completeRegistrationRole.mockClear();
  render(
    <MemoryRouter initialEntries={['/completar-perfil?next=%2Funirse%2FABC123']}>
      <CompleteRolePage />
    </MemoryRouter>,
  );
  expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  screen.getAllByRole('checkbox').forEach((box) => fireEvent.click(box));
  fireEvent.click(screen.getByRole('button', { name: 'Unirse al torneo' }));
  await waitFor(() => expect(auth.completeRegistrationRole).toHaveBeenCalledWith('player'));
  expect(auth.completeRegistrationRole).toHaveBeenCalledOnce();
});
