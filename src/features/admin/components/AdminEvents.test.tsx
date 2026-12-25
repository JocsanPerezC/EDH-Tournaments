import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { removeEventImage, setEventHidden, type AdminEvent } from '@/data/adminRepository';
import { AdminEvents } from '@/features/admin/components/AdminEvents';

vi.mock('@/data/adminRepository', () => ({ setEventHidden: vi.fn(), removeEventImage: vi.fn() }));

const event = (id: string, extra: Partial<AdminEvent> = {}): AdminEvent => ({
  id,
  name: `Event ${id}`,
  format: 'Commander',
  ownerId: 'owner',
  venueId: 'venue',
  status: 'active',
  closed: false,
  visibility: 'public',
  hidden: false,
  tournamentCount: 0,
  ...extra,
});

function setup(events: AdminEvent[], isSuperAdmin = true, filter = '') {
  const onChanged = vi.fn().mockResolvedValue(undefined);
  render(
    <MemoryRouter>
      <AdminEvents
        events={events}
        venues={[]}
        profilesById={new Map()}
        isSuperAdmin={isSuperAdmin}
        search=""
        filter={filter}
        sortValue=""
        page={1}
        onChange={vi.fn()}
        onOpenOrganizer={vi.fn()}
        onChanged={onChanged}
      />
    </MemoryRouter>,
  );
  return onChanged;
}
const openMenu = () => fireEvent.click(screen.getByRole('button', { name: /options/i }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('AdminEvents', () => {
  it('oculta un evento público solo después de confirmar', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const onChanged = setup([event('1')]);
    openMenu();
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    expect(setEventHidden).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    openMenu();
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(setEventHidden).toHaveBeenCalledWith('1', true);
  });

  it('vuelve a mostrar un evento oculto', async () => {
    const onChanged = setup([event('1', { visibility: 'private', hidden: true })]);
    openMenu();
    fireEvent.click(screen.getByRole('button', { name: 'Show again' }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(setEventHidden).toHaveBeenCalledWith('1', false);
  });

  it('quita la imagen', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const onChanged = setup([event('1', { imageUrl: '/x.png' })]);
    openMenu();
    fireEvent.click(screen.getByRole('button', { name: 'Remove image' }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(removeEventImage).toHaveBeenCalledWith('1');
  });

  it('no ofrece acciones a un administrador ni en un evento que su dueño dejó privado', () => {
    setup([event('1')], false);
    expect(screen.queryByRole('button', { name: /options/i })).toBeNull();
    cleanup();
    setup([event('1', { visibility: 'private' })]);
    expect(screen.queryByRole('button', { name: /options/i })).toBeNull();
  });

  it('filtra los ocultos', () => {
    setup([event('1'), event('2', { visibility: 'private', hidden: true })], true, 'hidden');
    const table = screen.getByRole('table');
    expect(within(table).queryByText('Event 1')).toBeNull();
    expect(within(table).getByText('Event 2')).toBeTruthy();
  });
});
