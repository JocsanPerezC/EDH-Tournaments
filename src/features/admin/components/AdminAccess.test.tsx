import { render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { AdminAccess } from '@/features/admin/components/AdminAccess';
import i18n from '@/i18n';

vi.mock('@/data/adminActivityRepository', () => ({
  loadFailedLogins: async () => [],
  loadAccessStats: async () => ({
    since: '2026-01-01T00:00:00+00:00',
    total: 5,
    accounts: 2,
    failed: 1,
    byDay: [{ day: '2026-01-03', count: 5 }],
    failedByDay: [{ day: '2026-01-03', count: 1 }],
    byCountry: [{ label: 'CR', count: 5 }],
    byBrowser: [],
    byDevice: [],
  }),
}));

const show = (days: number) =>
  render(
    <AdminAccess
      refreshToken={0}
      days={days}
      inactiveDays={30}
      managedUsers={[]}
      profilesById={new Map()}
      onChange={vi.fn()}
      onOpenAccount={vi.fn()}
    />,
  );

describe('Accesos en administración', () => {
  beforeAll(() => i18n.changeLanguage('es'));

  it('hasta 90 días muestra los accesos y los intentos fallidos por día', async () => {
    show(90);
    expect(await screen.findByRole('table', { name: 'Accesos por día' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Intentos fallidos por día' })).toBeInTheDocument();
  });

  it('en un año agrupa por semana y aclara que los fallidos son de 90 días', async () => {
    show(364);
    expect(await screen.findByRole('table', { name: 'Accesos por semana' })).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: /fallidos/ })).toBeNull();
    expect(screen.getByText('Intentos fallidos (últimos 90 días)')).toBeInTheDocument();
    expect(screen.getByText('Costa Rica')).toBeInTheDocument();
  });
});
