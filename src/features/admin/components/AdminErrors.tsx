import { Check, Copy, RotateCcw } from 'lucide-react';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { copyWithToast } from '@/components/ui/clipboard';
import { FilterSelect } from '@/components/ui/FilterControls';
import { setErrorResolved, type AdminProfile, type AppError } from '@/data/adminRepository';
import { displayDateTime } from '@/features/admin/adminFormat';
import {
  nextSort,
  paginate,
  parseSort,
  sortParam,
  sortRows,
  type SortState,
} from '@/features/admin/adminStats';
import { AdminPagination, SortHeader } from '@/features/admin/components/AdminTable';
import { AdminToolbar } from '@/features/admin/components/AdminToolbar';
import { useModeration } from '@/features/admin/useModeration';
import i18n from '@/i18n';

type ErrorFilter = 'open' | 'resolved' | 'all';
const FILTERS: ErrorFilter[] = ['open', 'resolved', 'all'];
type SortKey = 'fecha' | 'veces';
const SORT_KEYS: SortKey[] = ['fecha', 'veces'];
const DEFAULT_SORT: SortState<SortKey> = { key: 'fecha', direction: 'desc' };

const matches = (error: AppError, filter: ErrorFilter) =>
  filter === 'all' || error.resolved === (filter === 'resolved');

/** Todo lo que hace falta para investigarlo, listo para pegar. */
const report = (error: AppError) =>
  [
    `[${error.kind}] ${error.message}`,
    `${error.route} · ${error.browser} · ${error.version || '—'} · ×${error.occurrences}`,
    `${error.firstSeenAt} → ${error.lastSeenAt}`,
    error.stack,
  ]
    .filter(Boolean)
    .join('\n');

/** Fallos inesperados que la app avisó, agrupados. Solo superadministración. */
export function AdminErrors({
  errors,
  profilesById,
  search,
  filter: filterValue,
  sortValue,
  page,
  onChange,
  onOpenAccount,
  onChanged,
}: {
  errors: AppError[];
  profilesById: Map<string, AdminProfile>;
  search: string;
  filter: string;
  sortValue: string;
  page: number;
  onChange: (changes: Record<string, string | number | null>) => void;
  onOpenAccount: (id: string) => void;
  /** Vuelve a cargar la consola después de una acción. */
  onChanged: () => Promise<void>;
}) {
  const { busyId, run } = useModeration(onChanged);
  const filter = FILTERS.find((value) => value === filterValue) ?? 'open';
  const sort = parseSort(sortValue, SORT_KEYS, DEFAULT_SORT);
  const searched = errors.filter((error) =>
    `${error.message} ${error.route} ${error.browser} ${profilesById.get(error.lastProfileId ?? '')?.displayName ?? ''}`
      .toLocaleLowerCase()
      .includes(search.toLocaleLowerCase()),
  );
  const visible = sortRows(
    searched.filter((error) => matches(error, filter)),
    sort,
    (error, key) => (key === 'fecha' ? error.lastSeenAt : error.occurrences),
  );
  const current = paginate(visible, page);
  const onSort = (key: SortKey) =>
    onChange({ orden: sortParam(nextSort(sort, key, SORT_KEYS), DEFAULT_SORT), pagina: null });

  const toggle = ({ id, resolved }: AppError) =>
    void run(String(id), async () => {
      await setErrorResolved(id, !resolved);
      return i18n.t(resolved ? 'app.admin.errors.reopenedToast' : 'app.admin.errors.resolvedToast');
    });

  return (
    <section className="app-panel admin-panel">
      <AdminToolbar
        search={search}
        onSearch={(value) => onChange({ q: value, pagina: null })}
        searchLabel={i18n.t('app.admin.errors.search')}
        total={
          visible.length === errors.length
            ? i18n.t('app.admin.total', { count: errors.length })
            : i18n.t('app.admin.shownOfTotal', { shown: visible.length, total: errors.length })
        }
        actions={
          <FilterSelect<ErrorFilter>
            label={i18n.t('app.admin.filters.status')}
            value={filter}
            onChange={(value) =>
              onChange({ estado: value === 'open' ? null : value, pagina: null })
            }
            options={FILTERS.map((value) => ({
              value,
              label: i18n.t(`app.admin.errors.filters.${value}`),
              count: searched.filter((error) => matches(error, value)).length,
            }))}
          />
        }
      />
      {visible.length === 0 ? (
        <p className="admin-empty">
          {i18n.t(
            filter === 'open' && !search ? 'app.admin.errors.none' : 'app.admin.errors.empty',
          )}
        </p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table min-w-[820px]">
            <thead>
              <tr>
                <th scope="col">{i18n.t('app.admin.errors.error')}</th>
                <SortHeader
                  label={i18n.t('app.admin.errors.times')}
                  sortKey="veces"
                  sort={sort}
                  onSort={onSort}
                />
                <SortHeader
                  label={i18n.t('app.admin.errors.lastSeen')}
                  sortKey="fecha"
                  sort={sort}
                  onSort={onSort}
                />
                <th scope="col">{i18n.t('app.admin.errors.lastAccount')}</th>
                <th scope="col" className="is-end">
                  <span className="sr-only">{i18n.t('app.common.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {current.rows.map((error) => {
                const profile = profilesById.get(error.lastProfileId ?? '');
                return (
                  <tr key={error.id}>
                    <td className="admin-error">
                      <strong className="admin-table__primary">{error.message}</strong>
                      <span className="admin-table__secondary">
                        {[
                          i18n.t(`app.admin.errors.kinds.${error.kind}`),
                          error.route,
                          error.browser,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                      {error.stack && (
                        <details>
                          <summary>{i18n.t('app.admin.errors.details')}</summary>
                          {/* Con scroll propio: enfocable para recorrerlo con el teclado. */}
                          <pre tabIndex={0}>{error.stack}</pre>
                        </details>
                      )}
                    </td>
                    <td className="tabular-nums">{error.occurrences}</td>
                    <td className="admin-muted whitespace-nowrap">
                      {displayDateTime(error.lastSeenAt)}
                    </td>
                    <td>
                      {profile ? (
                        <button
                          type="button"
                          className="admin-link"
                          onClick={() => onOpenAccount(profile.id)}
                        >
                          {profile.displayName}
                        </button>
                      ) : (
                        <span className="admin-muted">{i18n.t('app.admin.errors.noAccount')}</span>
                      )}
                    </td>
                    <td className="is-end">
                      <ActionMenu
                        label={i18n.t('app.common.optionsFor', { name: error.message })}
                        className="app-button app-button--icon app-button--quiet"
                        actions={[
                          {
                            label: i18n.t(
                              error.resolved
                                ? 'app.admin.errors.reopen'
                                : 'app.admin.errors.resolve',
                            ),
                            icon: error.resolved ? RotateCcw : Check,
                            disabled: busyId === String(error.id),
                            onSelect: () => toggle(error),
                          },
                          {
                            label: i18n.t('app.admin.errors.copy'),
                            icon: Copy,
                            onSelect: () =>
                              void copyWithToast(
                                report(error),
                                i18n.t('app.admin.errors.copied'),
                                i18n.t('app.admin.errors.copyFailed'),
                              ),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <AdminPagination
        {...current}
        total={visible.length}
        onPage={(next) => onChange({ pagina: next > 1 ? next : null })}
      />
    </section>
  );
}
