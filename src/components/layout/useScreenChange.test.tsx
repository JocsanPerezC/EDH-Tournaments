import { lazy, Suspense } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it } from 'vitest';
import { AuthenticatedShell } from '@/components/layout/AuthenticatedShell';
import { ShowcaseAuthProvider } from '@/features/showcase/providers';
import i18n from '@/i18n';

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

it('marca la opción tocada y avisa mientras su pantalla se descarga', async () => {
  window.history.replaceState(null, '', '/dashboard');
  const Slow = lazy(() => new Promise<never>(() => {}));
  render(
    <BrowserRouter>
      <ShowcaseAuthProvider player={false}>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/eventos" element={<Slow />} />
            <Route
              path="*"
              element={
                <AuthenticatedShell>
                  <button type="button">Otra cosa</button>
                </AuthenticatedShell>
              }
            />
          </Routes>
        </Suspense>
      </ShowcaseAuthProvider>
    </BrowserRouter>,
  );
  const menu = within(screen.getByRole('navigation', { name: i18n.t('app.shell.navigation') }));
  const home = menu.getByRole('link', { name: i18n.t('app.shell.home') });
  const events = menu.getByRole('link', { name: i18n.t('app.events.mine') });
  fireEvent.click(screen.getByRole('button', { name: 'Otra cosa' }));
  expect(home).toHaveClass('is-active');
  expect(screen.queryByText(i18n.t('app.common.loading'))).toBeNull();

  fireEvent.click(events);
  expect(events).toHaveClass('is-active');
  expect(home).not.toHaveClass('is-active');
  expect(screen.getByText(i18n.t('app.common.loading'))).toBeInTheDocument();

  // Si se arrepiente y vuelve a la de antes, nada queda cargando.
  fireEvent.click(home);
  expect(home).toHaveClass('is-active');
  expect(screen.queryByText(i18n.t('app.common.loading'))).toBeNull();
});
