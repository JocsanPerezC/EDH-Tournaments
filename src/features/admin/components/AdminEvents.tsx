import { useState } from 'react';
import { ExternalLink, Eye, EyeOff, ImageOff, Info, Pencil } from 'lucide-react';
import { ActionMenu, type MenuAction } from '@/components/ui/ActionMenu';
import { showToast } from '@/components/ui/toast';
import { FilterSelect } from '@/components/ui/FilterControls';
import {
  removeEventImage,
  setEventHidden,
  type AdminEvent,
  type AdminProfile,
  type AdminTournament,
  type AdminVenue,
} from '@/data/adminRepository';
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
import { AdminEventDetail } from '@/features/admin/components/AdminEventDetail';
import { AdminEventEdit } from '@/features/admin/components/AdminEventEdit';
import { useModeration } from '@/features/admin/useModeration';
import i18n from '@/i18n';

type EventFilter = 'all' | AdminEvent['status'] | 'hidden';
const FILTERS: EventFilter[] = ['all', 'active', 'paused', 'ended', 'hidden'];
type SortKey = 'nombre' | 'organizador' | 'sede' | 'estado' | 'torneos';
const SORT_KEYS: SortKey[] = ['nombre', 'organizador', 'sede', 'estado', 'torneos'];
const DEFAULT_SORT: SortState<SortKey> = { key: 'nombre', direction: 'asc' };

const matches = (event: AdminEvent, filter: EventFilter) =>
  filter === 'all' || (filter === 'hidden' ? event.hidden : event.status === filter);

export function AdminEvents({
  events,
  venues,
  tournaments,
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
  events: AdminEvent[];
  venues: AdminVenue[];
  tournaments: AdminTournament[];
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
  const open = events.find((event) => event.id === selected?.id);
  const filter = FILTERS.find((value) => value === filterValue) ?? 'all';
  const sort = parseSort(sortValue, SORT_KEYS, DEFAULT_SORT);
  const venuesById = new Map(venues.map((venue) => [venue.id, venue]));
  const placeOf = (event: AdminEvent) => {
    const venue = venuesById.get(event.venueId);
    return {
      name: venue?.name ?? '',
      area: venue ? venueArea(venue, countryName(venue.country, i18n.language)) : '',
    };
  };
  const ownerOf = (event: AdminEvent) => profilesById.get(event.ownerId)?.displayName ?? '';
  const searched = events.filter((event) =>
    `${event.name} ${event.format} ${ownerOf(event)} ${Object.values(placeOf(event)).join(' ')}`
      .toLocaleLowerCase()
      .includes(search.toLocaleLowerCase()),
  );
  const visible = sortRows(
    searched.filter((event) => matches(event, filter)),
    sort,
    (event, key) =>
      key === 'nombre'
        ? event.name
        : key === 'organizador'
          ? ownerOf(event)
          : key === 'sede'
            ? placeOf(event).name
            : key === 'estado'
              ? i18n.t(`app.events.${event.status}`)
              : event.tournamentCount,
  );
  const current = paginate(visible, page);
  const onSort = (key: SortKey) =>
    onChange({ orden: sortParam(nextSort(sort, key, ['torneos']), DEFAULT_SORT), pagina: null });

  const toggleHidden = (event: AdminEvent) => {
    const { name, hidden } = event;
    if (!hidden && !window.confirm(i18n.t('app.admin.events.hideConfirm', { name }))) return;
    void run(event.id, async () => {
      await setEventHidden(event.id, !hidden);
      return i18n.t(hidden ? 'app.admin.shownToast' : 'app.admin.hiddenToast', { name });
    });
  };
  const removeImage = (event: AdminEvent) => {
    const { name } = event;
    if (!window.confirm(i18n.t('app.admin.events.removeImageConfirm', { name }))) return;
    void run(event.id, async () =>
      i18n.t(
        (await removeEventImage(event.id))
          ? 'app.admin.events.imageRemoved'
          : 'app.admin.events.imageKept',
        { name },
      ),
    );
  };
  const actionsFor = (event: AdminEvent): MenuAction[] => {
    const disabled = busyId === event.id;
    return [
      {
        label: i18n.t('app.admin.venues.details'),
        icon: Info,
        onSelect: () => setSelected({ id: event.id, editing: false }),
      },
      // La página de un evento privado solo la abren su organizador y sus participantes.
      ...(event.visibility !== 'private'
        ? [{ label: i18n.t('app.events.backToEvent'), icon: ExternalLink, to: `/e/${event.id}` }]
        : []),
      ...(isSuperAdmin
        ? [
            {
              label: i18n.t('app.admin.events.edit'),
              icon: Pencil,
              onSelect: () => setSelected({ id: event.id, editing: true }),
            },
          ]
        : []),
      ...(isSuperAdmin && (event.hidden || event.visibility !== 'private')
        ? [
            {
              label: i18n.t(event.hidden ? 'app.admin.show' : 'app.admin.hide'),
              icon: event.hidden ? Eye : EyeOff,
              disabled,
              onSelect: () => toggleHidden(event),
            },
          ]
        : []),
      ...(isSuperAdmin && event.imageUrl
        ? [
            {
              label: i18n.t('app.admin.events.removeImage'),
              icon: ImageOff,
              danger: true,
              disabled,
              onSelect: () => removeImage(event),
            },
          ]
        : []),
    ];
  };

  return (
    <section className="app-panel admin-panel">
      <AdminToolbar
        search={search}
        onSearch={(value) => onChange({ q: value, pagina: null })}
        searchLabel={i18n.t('app.admin.events.search')}
        total={
          visible.length === events.length
            ? i18n.t('app.admin.total', { count: events.length })
            : i18n.t('app.admin.shownOfTotal', { shown: visible.length, total: events.length })
        }
        actions={
          <FilterSelect<EventFilter>
            label={i18n.t('app.admin.filters.status')}
            value={filter}
            onChange={(value) => onChange({ estado: value === 'all' ? null : value, pagina: null })}
            options={FILTERS.map((value) => ({
              value,
              label:
                value === 'all'
                  ? i18n.t('app.admin.filters.all')
                  : value === 'hidden'
                    ? i18n.t('app.admin.hiddenItems')
                    : i18n.t(`app.events.${value}`),
              count: searched.filter((event) => matches(event, value)).length,
            }))}
          />
        }
      />
      {visible.length === 0 ? (
        <p className="admin-empty">{i18n.t('app.admin.events.empty')}</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table min-w-[960px]">
            <thead>
              <tr>
                {(
                  [
                    ['nombre', i18n.t('app.admin.tournaments.event')],
                    ['organizador', i18n.t('app.admin.tournaments.organizer')],
                    ['sede', i18n.t('app.admin.venues.venue')],
                    ['estado', i18n.t('app.common.status')],
                    ['torneos', i18n.t('app.admin.tabs.tournaments')],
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
              {current.rows.map((event) => {
                const place = placeOf(event);
                return (
                  <tr key={event.id}>
                    <td>
                      <span className="admin-event">
                        {event.imageUrl && <img src={event.imageUrl} alt="" loading="lazy" />}
                        <span>
                          <strong className="admin-table__primary">
                            <button
                              type="button"
                              className="admin-link"
                              onClick={() => setSelected({ id: event.id, editing: false })}
                            >
                              {event.name}
                            </button>
                          </strong>
                          <span className="admin-table__secondary">{event.format}</span>
                        </span>
                      </span>
                    </td>
                    <td>
                      <Organizer
                        profile={profilesById.get(event.ownerId)}
                        onOpen={onOpenOrganizer}
                      />
                    </td>
                    <td>
                      <span className="block">{place.name || '—'}</span>
                      <span className="admin-table__secondary">{place.area}</span>
                    </td>
                    <td>
                      <span
                        className={`admin-pill${event.status === 'active' ? ' is-public' : ''}`}
                      >
                        {i18n.t(`app.events.${event.status}`)}
                      </span>
                    </td>
                    <td className="tabular-nums">{event.tournamentCount}</td>
                    <td>
                      <Visibility
                        isPublic={event.visibility === 'public'}
                        hidden={event.hidden}
                        label={
                          event.visibility === 'unlisted'
                            ? i18n.t('app.eventFields.unlisted')
                            : undefined
                        }
                      />
                    </td>
                    <td className="is-end">
                      <ActionMenu
                        label={i18n.t('app.common.optionsFor', { name: event.name })}
                        className="app-button app-button--icon app-button--quiet"
                        actions={actionsFor(event)}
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
      {open && !selected?.editing && (
        <AdminEventDetail
          event={open}
          owner={profilesById.get(open.ownerId)}
          place={Object.values(placeOf(open)).filter(Boolean).join(' · ')}
          tournaments={tournaments.filter((tournament) => tournament.eventId === open.id)}
          canEdit={isSuperAdmin}
          onEdit={() => setSelected({ id: open.id, editing: true })}
          onClose={() => setSelected(undefined)}
        />
      )}
      {open && selected?.editing && isSuperAdmin && (
        <AdminEventEdit
          event={open}
          onClose={() => setSelected(undefined)}
          onSaved={(name) => {
            setSelected(undefined);
            showToast(i18n.t('app.admin.venues.saved', { name }));
            void onChanged();
          }}
        />
      )}
    </section>
  );
}
