import { useState } from 'react';
import { ExternalLink, Eye, EyeOff, Info, Pencil } from 'lucide-react';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { showToast } from '@/components/ui/toast';
import { VenueDialog } from '@/components/venues/VenueDialog';
import { FilterSelect } from '@/components/ui/FilterControls';
import { setVenueHidden, type AdminProfile, type AdminVenue } from '@/data/adminRepository';
import { countryName } from '@/domain/countries';
import { venueArea } from '@/domain/venues';
import {
  nextSort,
  paginate,
  parseSort,
  sortParam,
  sortRows,
  type SortState,
} from '@/features/admin/adminStats';
import {
  AdminPagination,
  Organizer,
  SortHeader,
  Visibility,
} from '@/features/admin/components/AdminTable';
import { AdminToolbar } from '@/features/admin/components/AdminToolbar';
import { AdminVenueDetail } from '@/features/admin/components/AdminVenueDetail';
import { useModeration } from '@/features/admin/useModeration';
import i18n from '@/i18n';

type VenueFilter = 'all' | 'public' | 'private' | 'hidden';
const FILTERS: VenueFilter[] = ['all', 'public', 'private', 'hidden'];
type SortKey = 'nombre' | 'organizador' | 'pais' | 'eventos';
const SORT_KEYS: SortKey[] = ['nombre', 'organizador', 'pais', 'eventos'];
const DEFAULT_SORT: SortState<SortKey> = { key: 'nombre', direction: 'asc' };

const visibilityOf = (venue: AdminVenue): VenueFilter =>
  venue.hidden ? 'hidden' : venue.isPublic ? 'public' : 'private';

export function AdminVenues({
  venues,
  profilesById,
  isSuperAdmin,
  search,
  filter: filterValue,
  sortValue,
  page,
  onChange,
  onOpenOrganizer,
  onChanged,
}: {
  venues: AdminVenue[];
  profilesById: Map<string, AdminProfile>;
  isSuperAdmin: boolean;
  search: string;
  filter: string;
  sortValue: string;
  page: number;
  onChange: (changes: Record<string, string | number | null>) => void;
  onOpenOrganizer: (id: string) => void;
  /** Vuelve a cargar la consola después de una acción. */
  onChanged: () => Promise<void>;
}) {
  const { busyId, run } = useModeration(onChanged);
  const [selected, setSelected] = useState<{ id: string; editing: boolean }>();
  const open = venues.find((venue) => venue.id === selected?.id);
  const filter = FILTERS.find((value) => value === filterValue) ?? 'all';
  const sort = parseSort(sortValue, SORT_KEYS, DEFAULT_SORT);
  const countryOf = (venue: AdminVenue) => countryName(venue.country, i18n.language);
  const ownerOf = (venue: AdminVenue) => profilesById.get(venue.ownerId)?.displayName ?? '';
  const searched = venues.filter((venue) =>
    `${venue.name} ${venueArea(venue, countryOf(venue))} ${ownerOf(venue)}`
      .toLocaleLowerCase()
      .includes(search.toLocaleLowerCase()),
  );
  const matching = (value: VenueFilter) =>
    searched.filter((venue) => value === 'all' || visibilityOf(venue) === value);
  const visible = sortRows(matching(filter), sort, (venue, key) =>
    key === 'nombre'
      ? venue.name
      : key === 'organizador'
        ? ownerOf(venue)
        : key === 'pais'
          ? countryOf(venue)
          : venue.eventCount,
  );
  const current = paginate(visible, page);
  const onSort = (key: SortKey) =>
    onChange({ orden: sortParam(nextSort(sort, key, ['eventos']), DEFAULT_SORT), pagina: null });
  const labels: Record<VenueFilter, string> = {
    all: i18n.t('app.admin.filters.allVenues'),
    public: i18n.t('app.venues.public'),
    private: i18n.t('app.venues.private'),
    hidden: i18n.t('app.admin.venues.hidden'),
  };

  const toggleHidden = ({ id, name, hidden }: AdminVenue) => {
    if (!hidden && !window.confirm(i18n.t('app.admin.venues.hideConfirm', { name }))) return;
    void run(id, async () => {
      await setVenueHidden(id, !hidden);
      return i18n.t(hidden ? 'app.admin.shownToast' : 'app.admin.hiddenToast', { name });
    });
  };

  return (
    <section className="app-panel admin-panel">
      <AdminToolbar
        search={search}
        onSearch={(value) => onChange({ q: value, pagina: null })}
        searchLabel={i18n.t('app.admin.venues.search')}
        total={
          visible.length === venues.length
            ? i18n.t('app.admin.total', { count: venues.length })
            : i18n.t('app.admin.shownOfTotal', { shown: visible.length, total: venues.length })
        }
        actions={
          <FilterSelect<VenueFilter>
            label={i18n.t('app.admin.filters.visibility')}
            value={filter}
            onChange={(value) =>
              onChange({ visibilidad: value === 'all' ? null : value, pagina: null })
            }
            options={FILTERS.map((value) => ({
              value,
              label: labels[value],
              count: matching(value).length,
            }))}
          />
        }
      />
      {visible.length === 0 ? (
        <p className="admin-empty">{i18n.t('app.admin.venues.empty')}</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table min-w-[820px]">
            <thead>
              <tr>
                {(
                  [
                    ['nombre', i18n.t('app.admin.venues.venue')],
                    ['organizador', i18n.t('app.admin.tournaments.organizer')],
                    ['pais', i18n.t('app.venues.form.country')],
                    ['eventos', i18n.t('app.admin.tabs.events')],
                  ] as const
                ).map(([key, label]) => (
                  <SortHeader key={key} label={label} sortKey={key} sort={sort} onSort={onSort} />
                ))}
                <th scope="col">{i18n.t('app.admin.tournaments.visibility')}</th>
                <th scope="col" className="is-end">
                  <span className="sr-only">{i18n.t('app.common.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {current.rows.map((venue) => (
                <tr key={venue.id}>
                  <td>
                    <strong className="admin-table__primary">
                      <button
                        type="button"
                        className="admin-link"
                        onClick={() => setSelected({ id: venue.id, editing: false })}
                      >
                        {venue.name}
                      </button>
                    </strong>
                    <span className="admin-table__secondary">{venueArea(venue)}</span>
                  </td>
                  <td>
                    <Organizer profile={profilesById.get(venue.ownerId)} onOpen={onOpenOrganizer} />
                  </td>
                  <td>{countryOf(venue)}</td>
                  <td className="tabular-nums">{venue.eventCount}</td>
                  <td>
                    <Visibility
                      hidden={venue.hidden}
                      isPublic={venue.isPublic}
                      label={labels[visibilityOf(venue)]}
                    />
                  </td>
                  <td className="is-end">
                    <ActionMenu
                      label={i18n.t('app.common.optionsFor', { name: venue.name })}
                      className="app-button app-button--icon app-button--quiet"
                      actions={[
                        {
                          label: i18n.t('app.admin.venues.details'),
                          icon: Info,
                          onSelect: () => setSelected({ id: venue.id, editing: false }),
                        },
                        ...(venue.isPublic
                          ? [
                              {
                                label: i18n.t('app.admin.venues.publicPage'),
                                icon: ExternalLink,
                                to: `/s/${venue.id}`,
                              },
                            ]
                          : []),
                        ...(isSuperAdmin
                          ? [
                              {
                                label: i18n.t('app.venues.edit'),
                                icon: Pencil,
                                onSelect: () => setSelected({ id: venue.id, editing: true }),
                              },
                            ]
                          : []),
                        ...(isSuperAdmin && (venue.isPublic || venue.hidden)
                          ? [
                              {
                                label: i18n.t(venue.hidden ? 'app.admin.show' : 'app.admin.hide'),
                                icon: venue.hidden ? Eye : EyeOff,
                                disabled: busyId === venue.id,
                                onSelect: () => toggleHidden(venue),
                              },
                            ]
                          : []),
                      ]}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <AdminPagination
        {...current}
        total={visible.length}
        onPage={(next) => onChange({ pagina: next > 1 ? next : null })}
      />
      {open && !selected?.editing && (
        <AdminVenueDetail
          venue={open}
          owner={profilesById.get(open.ownerId)}
          visibility={labels[visibilityOf(open)]}
          isSuperAdmin={isSuperAdmin}
          onEdit={() => setSelected({ id: open.id, editing: true })}
          onClose={() => setSelected(undefined)}
        />
      )}
      {/* Sin canPublish: publicar una dirección lo decide su organizador, no quien corrige datos. */}
      {open && selected?.editing && isSuperAdmin && (
        <VenueDialog
          initial={open}
          canPublish={false}
          onClose={() => setSelected(undefined)}
          onSaved={(venue) => {
            setSelected(undefined);
            showToast(i18n.t('app.admin.venues.saved', { name: venue.name }));
            void onChanged();
          }}
        />
      )}
    </section>
  );
}
