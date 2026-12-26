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

it('una cuenta nueva de Google acepta los términos y confirma su edad', async () => {
  render(
    <MemoryRouter>
      <CompleteRolePage />
    </MemoryRouter>,
  );
  const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
  const [legal, age] = screen.getAllByRole('checkbox');
  submit();
  expect(legal).toHaveFocus();
  expect(legal).toHaveAccessibleDescription(/Debes aceptar los Términos/);
  expect(age).toHaveAccessibleDescription(/Confirma tu edad/);

  fireEvent.click(legal);
  submit();
  expect(age).toHaveFocus();
  expect(auth.acceptLegalConsent).not.toHaveBeenCalled();

  fireEvent.click(age);
  submit();
  await waitFor(() => expect(auth.completeRegistrationRole).toHaveBeenCalledWith('player'));
  expect(auth.acceptLegalConsent).toHaveBeenCalledOnce();
});
