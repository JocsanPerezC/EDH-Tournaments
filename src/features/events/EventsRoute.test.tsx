import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PublicEventRoute } from '@/features/events/EventsRoute';
import { showcaseEventDetail } from '@/features/showcase/fixtures/events';
import { ShowcaseAuthProvider, ShowcaseTournamentProvider } from '@/features/showcase/providers';
import i18n from '@/i18n';

vi.mock('@/data/eventRepository', async (original) => ({
  ...(await original<object>()),
  getEvent: async () => ({ ...showcaseEventDetail, canManage: true }),
}));

const open = () =>
  render(
    <MemoryRouter initialEntries={['/e/' + showcaseEventDetail.id]}>
      <ShowcaseAuthProvider>
        <ShowcaseTournamentProvider>
          <Routes>
            <Route path="/e/:id" element={<PublicEventRoute />} />
          </Routes>
        </ShowcaseTournamentProvider>
      </ShowcaseAuthProvider>
    </MemoryRouter>,
  );

describe('Vista pública de un evento propio', () => {
  beforeAll(() => i18n.changeLanguage('es'));
  afterEach(() => {
    cleanup();
    window.opener = null;
  });

  it('en su propia pestaña va sin menú y ofrece cerrarla', async () => {
    window.opener = window;
    const close = vi.spyOn(window, 'close').mockImplementation(() => undefined);
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar pestaña' }));
    expect(close).toHaveBeenCalledOnce();
    await screen.findByRole('heading', { level: 1, name: showcaseEventDetail.name });
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Volver a Administrar' })).toBeNull();
  });

  it('si se entró por el enlace, conserva el menú y el de volver', async () => {
    open();
    expect(await screen.findByRole('link', { name: 'Volver a Administrar' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Cerrar pestaña' })).toBeNull();
  });
});
