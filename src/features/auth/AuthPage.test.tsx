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

it('al crear una cuenta pide la contraseña una sola vez y deja verla', () => {
  render(
    <MemoryRouter>
      <Auth screen="register" />
    </MemoryRouter>,
  );
  const password = screen.getByLabelText('Contraseña');
  expect(screen.queryByLabelText('Confirmar contraseña')).not.toBeInTheDocument();
  expect(screen.getByText('Al menos 8 caracteres')).toBeInTheDocument();
  expect(password).toHaveAttribute('type', 'password');
  fireEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));
  expect(password).toHaveAttribute('type', 'text');
});

it('no envía el registro hasta que la contraseña es válida', async () => {
  render(
    <MemoryRouter>
      <Auth screen="register" />
    </MemoryRouter>,
  );
  fireEvent.input(screen.getByLabelText('Nombre'), { target: { value: 'Ana' } });
  fireEvent.input(screen.getByLabelText('Apodo'), { target: { value: 'Anita' } });
  fireEvent.input(screen.getByLabelText('Correo'), { target: { value: 'ana@ejemplo.com' } });
  fireEvent.input(screen.getByLabelText('Contraseña'), { target: { value: 'corta' } });
  const [legal, age] = screen.getAllByRole('checkbox');
  fireEvent.click(legal);
  fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
  expect(age).toHaveAccessibleDescription(/Confirma tu edad/);
  fireEvent.click(age);
  expect(age).toBeValid();
  expect(screen.getByLabelText('Contraseña')).toBeInvalid();
  expect(authMocks.signUp).not.toHaveBeenCalled();
  fireEvent.input(screen.getByLabelText('Contraseña'), { target: { value: 'clave123' } });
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
