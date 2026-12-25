import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from '@/state/AuthContext';

type Session = { user: { id: string; user_metadata: object } } | null;
const mocks = vi.hoisted(() => ({
  emit: (_event: string, _session: unknown): void => undefined,
  profile: vi.fn(),
}));

vi.mock('@/data/adminUsersRepository', () => ({
  recordLoginAccess: async () => undefined,
  recordLoginFailure: async () => undefined,
}));
const session = (id: string): Session => ({ user: { id, user_metadata: {} } });
vi.mock('@/lib/supabase/client', () => {
  const client = {
    auth: {
      getSession: async () => ({ data: { session: session('ana') } }),
      onAuthStateChange: (callback: typeof mocks.emit) => {
        mocks.emit = callback;
        return { data: { subscription: { unsubscribe: () => undefined } } };
      },
    },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.profile }) }) }),
  };
  return {
    supabaseConfigured: true,
    hasStoredSession: () => true,
    loadSupabase: async () => client,
  };
});

// Responde en otra vuelta, como la red: así se alcanza a dibujar el estado de carga.
const later = (value: unknown) => () =>
  new Promise((resolve) => setTimeout(() => resolve(value), 5));
const profile = (role: string) => later({ data: { role, role_locked: true }, error: null });
const emit = (event: string, next: Session) =>
  act(async () => {
    mocks.emit(event, next);
  });
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
const users = new Set<unknown>();

function Screen() {
  const { loading, user, role } = useAuth();
  if (loading) return <p>cargando</p>;
  if (user) users.add(user);
  return (
    <>
      <p>{`${user?.id ?? 'sin sesión'} ${role ?? ''}`}</p>
      <input aria-label="nombre" />
    </>
  );
}

async function openForm() {
  render(
    <MemoryRouter initialEntries={['/sedes']}>
      <AuthProvider>
        <Screen />
      </AuthProvider>
    </MemoryRouter>,
  );
  await screen.findByText('ana organizer');
  fireEvent.change(screen.getByLabelText('nombre'), { target: { value: 'Mi tienda' } });
}

describe('AuthProvider al volver a la pestaña', () => {
  beforeEach(() => {
    localStorage.clear();
    users.clear();
    mocks.profile.mockReset().mockImplementation(profile('organizer'));
  });

  it('conserva lo escrito y el mismo usuario cuando Supabase repite la sesión', async () => {
    await openForm();
    const calls = mocks.profile.mock.calls.length;
    await emit('SIGNED_IN', session('ana'));
    await settle();
    expect(mocks.profile.mock.calls.length).toBe(calls + 1);
    expect(screen.getByLabelText('nombre')).toHaveValue('Mi tienda');
    expect(users.size).toBe(1);
  });

  it('actualiza el rol sin desmontar la pantalla y lo mantiene si falla la red', async () => {
    await openForm();
    mocks.profile.mockImplementation(profile('admin'));
    await emit('SIGNED_IN', session('ana'));
    await screen.findByText('ana admin');
    mocks.profile.mockImplementation(later({ data: null, error: new Error('sin red') }));
    await emit('TOKEN_REFRESHED', session('ana'));
    await settle();
    expect(screen.getByText('ana admin')).toBeVisible();
    expect(screen.getByLabelText('nombre')).toHaveValue('Mi tienda');
  });

  it('vuelve a cargar si cambia la cuenta y no revive una sesión cerrada', async () => {
    await openForm();
    await emit('SIGNED_IN', session('bruno'));
    await screen.findByText('bruno organizer');
    expect(screen.getByLabelText('nombre')).toHaveValue('');

    await emit('SIGNED_IN', session('bruno'));
    await emit('SIGNED_OUT', null);
    await settle();
    expect(screen.getByText('sin sesión')).toBeVisible();
  });
});
