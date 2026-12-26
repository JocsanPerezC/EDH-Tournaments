import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n';
import { Auth } from '@/features/auth/AuthPage';

const authMocks = vi.hoisted(() => ({
  signUp: vi.fn().mockResolvedValue(undefined),
  isNicknameAvailable: vi.fn().mockResolvedValue(true),
}));
vi.mock('@/state/AuthContext', () => ({
  useAuth: () => ({ configured: true, loading: false, user: null, ...authMocks }),
}));
vi.mock('@/components/layout/Layout', () => ({
  Layout: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock('@/features/auth/components/GoogleAuthButton', () => ({ GoogleAuthButton: () => null }));
vi.mock('@/features/auth/components/TurnstileCaptcha', () => ({ TurnstileCaptcha: () => null }));

beforeAll(async () => {
  await i18n.changeLanguage('es');
});
afterEach(cleanup);

describe.each(['login', 'register'] as const)('formulario %s', (page) => {
  it('valida el correo al salir del campo y actualiza el error al corregirlo', () => {
    render(
      <MemoryRouter>
        <Auth screen={page} />
      </MemoryRouter>,
    );
    const email = screen.getByLabelText('Correo');
    fireEvent.input(email, { target: { value: 'f' } });
    expect(screen.queryByText(/Escribe un correo válido/)).not.toBeInTheDocument();
    fireEvent.blur(email);
    expect(screen.getByText(/Escribe un correo válido/)).toBeInTheDocument();

    fireEvent.input(email, { target: { value: 'persona@ejemplo.com' } });
    expect(screen.queryByText(/Escribe un correo válido/)).not.toBeInTheDocument();
  });
});

it('pide confirmar la contraseña al crear una cuenta', () => {
  render(
    <MemoryRouter>
      <Auth screen="register" />
    </MemoryRouter>,
  );
  expect(screen.getByLabelText('Confirmar contraseña')).toBeInTheDocument();
  expect(screen.getByText('Al menos 8 caracteres')).toBeInTheDocument();
});

it('exige contraseñas coincidentes antes de enviar el registro', async () => {
  render(
    <MemoryRouter>
      <Auth screen="register" />
    </MemoryRouter>,
  );
  fireEvent.input(screen.getByLabelText('Nombre'), { target: { value: 'Ana' } });
  fireEvent.input(screen.getByLabelText('Apodo'), { target: { value: 'Anita' } });
  fireEvent.input(screen.getByLabelText('Correo'), { target: { value: 'ana@ejemplo.com' } });
  fireEvent.input(screen.getByLabelText('Contraseña'), { target: { value: 'clave123' } });
  fireEvent.input(screen.getByLabelText('Confirmar contraseña'), { target: { value: 'distinta' } });
  const [legal, age] = screen.getAllByRole('checkbox');
  fireEvent.click(legal);
  fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
  expect(age).toHaveAccessibleDescription(/Confirma tu edad/);
  fireEvent.click(age);
  expect(age).toBeValid();
  expect(screen.getByText('Las contraseñas no coinciden.')).toBeInTheDocument();
  expect(authMocks.signUp).not.toHaveBeenCalled();
  fireEvent.input(screen.getByLabelText('Confirmar contraseña'), { target: { value: 'clave123' } });
  fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
  await waitFor(() => expect(authMocks.signUp).toHaveBeenCalledOnce());
  expect(authMocks.signUp).toHaveBeenCalledWith(
    'Ana',
    'Anita',
    'ana@ejemplo.com',
    'clave123',
    expect.anything(),
    undefined,
  );
});
