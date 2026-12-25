import { FilterSelect } from '@/components/ui/FilterControls';
import { panel } from '@/components/ui/classes';
import type { AdminProfile } from '@/data/adminRepository';
import type { ManagedUser } from '@/data/adminUsersRepository';
import { pick, shownOfTotal } from '@/features/admin/adminFilters';
import { roleLabel } from '@/features/admin/adminFormat';
import {
  ACCOUNT_SORT_KEYS,
  nextSort,
  paginate,
  parseSort,
  sortParam,
  sortRows,
  type AccountSortKey,
  type SortState,
} from '@/features/admin/adminStats';
import { AdminAccountsTable } from '@/features/admin/components/AdminAccountsTable';
import { AdminPagination } from '@/features/admin/components/AdminTable';
import { AdminToolbar } from '@/features/admin/components/AdminToolbar';
import type { useAdminUrl } from '@/features/admin/useAdminUrl';
import i18n from '@/i18n';

type RoleFilter = 'all' | 'organizer' | 'player' | 'admin' | 'suspended';
const ROLE_FILTERS: RoleFilter[] = ['all', 'organizer', 'player', 'admin', 'suspended'];
const DEFAULT_ACCOUNT_SORT: SortState<AccountSortKey> = { key: 'registro', direction: 'desc' };

const matchesRole = (profile: AdminProfile, filter: RoleFilter) =>
  filter === 'all' ||
  (filter === 'suspended'
    ? Boolean(profile.suspendedAt)
    : filter === 'admin'
      ? profile.role === 'admin' || profile.role === 'super_admin'
      : profile.role === filter);

/** Sección Cuentas: búsqueda, rol, orden y página salen de la URL. */
export function AdminAccountsSection({
  accountProfiles,
  managedUsersById,
  isSuperAdmin,
  currentUserId,
  url,
  onOpen,
  onEdit,
  onDelete,
}: {
  accountProfiles: AdminProfile[];
  managedUsersById: Map<string, ManagedUser>;
  isSuperAdmin: boolean;
  currentUserId?: string;
  url: ReturnType<typeof useAdminUrl>;
  onOpen: (id: string) => void;
  onEdit: (profile: AdminProfile) => void;
  onDelete: (managed: ManagedUser) => void;
}) {
  const search = url.get('q');
  const page = Number(url.get('pagina')) || 1;
  const roleFilter = pick(url.get('rol'), ROLE_FILTERS, 'all');
  const accountSort = parseSort(url.get('orden'), ACCOUNT_SORT_KEYS, DEFAULT_ACCOUNT_SORT);
  const searchedProfiles = accountProfiles.filter((profile) =>
    `${profile.displayName} ${profile.nickname} ${profile.role} ${managedUsersById.get(profile.id)?.email ?? ''}`
      .toLocaleLowerCase()
      .includes(search.toLocaleLowerCase()),
  );
  const visibleProfiles = sortRows(
    searchedProfiles.filter((profile) => matchesRole(profile, roleFilter)),
    accountSort,
    (profile, key) =>
      key === 'nombre'
        ? profile.displayName
        : key === 'rol'
          ? roleLabel(profile.role)
          : key === 'registro'
            ? profile.createdAt
            : managedUsersById.get(profile.id)?.lastAccess?.accessedAt,
  );
  const accountPage = paginate(visibleProfiles, page);

  return (
    <section className={`${panel} admin-panel`}>
      <AdminToolbar
        search={search}
        onSearch={(value) => url.update({ q: value, pagina: null })}
        searchLabel={i18n.t('app.admin.accounts.search')}
        total={shownOfTotal(visibleProfiles.length, accountProfiles.length)}
        actions={
          <FilterSelect<RoleFilter>
            label={i18n.t('app.admin.filters.role')}
            value={roleFilter}
            onChange={(value) => url.update({ rol: value === 'all' ? null : value, pagina: null })}
            options={(
              [
                ['all', i18n.t('app.admin.filters.all')],
                ['organizer', i18n.t('app.admin.filters.organizers')],
                ['player', i18n.t('app.admin.filters.players')],
                ['admin', i18n.t('app.admin.filters.admins')],
                ['suspended', i18n.t('app.admin.filters.suspended')],
              ] as const
            ).map(([value, label]) => ({
              value,
              label,
              count: searchedProfiles.filter((profile) => matchesRole(profile, value)).length,
            }))}
          />
        }
      />
      <AdminAccountsTable
        profiles={accountPage.rows}
        managedUsersById={managedUsersById}
        isSuperAdmin={isSuperAdmin}
        currentUserId={currentUserId}
        sort={accountSort}
        onSort={(key) =>
          url.update({
            orden: sortParam(
              nextSort(accountSort, key, ['registro', 'acceso']),
              DEFAULT_ACCOUNT_SORT,
            ),
            pagina: null,
          })
        }
        onOpen={(profile) => onOpen(profile.id)}
        onEdit={onEdit}
        onDelete={(profile) => {
          const managed = managedUsersById.get(profile.id);
          if (managed) onDelete(managed);
        }}
      />
      <AdminPagination
        {...accountPage}
        total={visibleProfiles.length}
        onPage={(next) => url.update({ pagina: next > 1 ? next : null })}
      />
    </section>
  );
}
