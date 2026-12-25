import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setErrorResolved, type AppError } from '@/data/adminRepository';
import { AdminErrors } from '@/features/admin/components/AdminErrors';

vi.mock('@/data/adminRepository', () => ({ setErrorResolved: vi.fn() }));

const error = (id: number, extra: Partial<AppError> = {}): AppError => ({
  id,
  kind: 'script',
  message: `Failure ${id}`,
  stack: '',
  route: '/dashboard',
  version: 'abc1234',
  browser: 'Chrome · Android',
  occurrences: id,
  firstSeenAt: '2026-12-25T10:00:00Z',
  lastSeenAt: '2026-12-25T10:00:00Z',
  resolved: false,
  ...extra,
});

function setup(errors: AppError[], filter = '') {
  const onChanged = vi.fn().mockResolvedValue(undefined);
  render(
    <AdminErrors
      errors={errors}
      profilesById={new Map()}
      search=""
      filter={filter}
      sortValue=""
      page={1}
      onChange={vi.fn()}
      onOpenAccount={vi.fn()}
      onChanged={onChanged}
    />,
  );
  return onChanged;
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('AdminErrors', () => {
  it('muestra primero solo lo pendiente', () => {
    setup([error(1), error(2, { resolved: true })]);
    expect(screen.queryByText('Failure 1')).not.toBeNull();
    expect(screen.queryByText('Failure 2')).toBeNull();
  });

  it('marca un error como resuelto y vuelve a cargar', async () => {
    const onChanged = setup([error(1)]);
    fireEvent.click(screen.getByRole('button', { name: /options/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Mark as resolved' }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(setErrorResolved).toHaveBeenCalledWith(1, true);
  });
});
