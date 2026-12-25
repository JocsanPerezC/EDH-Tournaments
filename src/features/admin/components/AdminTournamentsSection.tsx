import { LayoutGrid, Table } from 'lucide-react';
import { FilterSelect } from '@/components/ui/FilterControls';
import { panel } from '@/components/ui/classes';
import type { AdminOverview, AdminProfile, AdminTournament } from '@/data/adminRepository';
import { pick, shownOfTotal } from '@/features/admin/adminFilters';
import {
  nextSort,
  paginate,
  parseSort,
  sortParam,
  sortRows,
  TOURNAMENT_SORT_KEYS,
  type SortState,
  type TournamentSortKey,
} from '@/features/admin/adminStats';
import { AdminPagination } from '@/features/admin/components/AdminTable';
import { AdminSegmented, AdminToolbar } from '@/features/admin/components/AdminToolbar';
import {
  AdminTournamentsTable,
  type TournamentView,
} from '@/features/admin/components/AdminTournamentsTable';
import type { useAdminUrl } from '@/features/admin/useAdminUrl';
import i18n from '@/i18n';

type StatusFilter = 'all' | 'activo' | 'finalizado';
/** Torneos de un evento o sueltos. */
type OriginFilter = 'all' | 'event' | 'standalone';
const STATUS_FILTERS: StatusFilter[] = ['all', 'activo', 'finalizado'];
const ORIGIN_FILTERS: OriginFilter[] = ['all', 'event', 'standalone'];
const matchesOrigin = (tournament: AdminTournament, filter: OriginFilter) =>
  filter === 'all' || Boolean(tournament.eventId) === (filter === 'event');
const DEFAULT_TOURNAMENT_SORT: SortState<TournamentSortKey> = { key: 'fecha', direction: 'desc' };

/** Sección Torneos: búsqueda, estado, origen, vista, orden y página salen de la URL. */
export function AdminTournamentsSection({
  overview,
  profilesById,
  isSuperAdmin,
  deletingId,
  url,
  onDelete,
  onOpenOrganizer,
}: {
  overview: AdminOverview;
  profilesById: Map<string, AdminProfile>;
  isSuperAdmin: boolean;
  deletingId?: string;
  url: ReturnType<typeof useAdminUrl>;
  onDelete: (tournament: AdminTournament) => void;
  onOpenOrganizer: (id: string) => void;
}) {
  const search = url.get('q');
  const page = Number(url.get('pagina')) || 1;
  const originFilter = pick(url.get('origen'), ORIGIN_FILTERS, 'all');
  const eventsById = new Map(overview.events?.map((event) => [event.id, event]));
  const statusFilter = pick(url.get('estado'), STATUS_FILTERS, 'all');
  const tournamentView = pick<TournamentView>(url.get('vista'), ['table', 'cards'], 'table');
  const tournamentSort = parseSort(url.get('orden'), TOURNAMENT_SORT_KEYS, DEFAULT_TOURNAMENT_SORT);
  const searchedTournaments = overview.tournaments.filter((tournament) =>
    `${tournament.name} ${tournament.format} ${eventsById.get(tournament.eventId ?? '')?.name ?? ''} ${profilesById.get(tournament.ownerId)?.displayName ?? ''}`
      .toLocaleLowerCase()
      .includes(search.toLocaleLowerCase()),
  );
  const visibleTournaments = sortRows(
    searchedTournaments.filter(
      (tournament) =>
        (statusFilter === 'all' || tournament.status === statusFilter) &&
        matchesOrigin(tournament, originFilter),
    ),
    tournamentSort,
    (tournament, key) =>
      key === 'nombre'
        ? tournament.name
        : key === 'organizador'
          ? profilesById.get(tournament.ownerId)?.displayName
          : key === 'estado'
            ? tournament.status
            : key === 'participantes'
              ? tournament.playerCount
              : key === 'rondas'
                ? tournament.roundCount
                : tournament.createdAt,
  );
  const tournamentPage = paginate(visibleTournaments, page);
  const maxPlayers = Math.max(1, ...visibleTournaments.map((tournament) => tournament.playerCount));

  return (
    <section className={`${panel} admin-panel`}>
      <AdminToolbar
        search={search}
        onSearch={(value) => url.update({ q: value, pagina: null })}
        searchLabel={i18n.t('app.admin.tournaments.search')}
        total={shownOfTotal(visibleTournaments.length, overview.tournaments.length)}
        actions={
          <>
            <AdminSegmented<TournamentView>
              label={i18n.t('app.admin.view.label')}
              value={tournamentView}
              onChange={(value) => url.update({ vista: value === 'table' ? null : value })}
              options={[
                { value: 'table', label: i18n.t('app.admin.view.table'), icon: Table },
                { value: 'cards', label: i18n.t('app.admin.view.cards'), icon: LayoutGrid },
              ]}
            />
            <FilterSelect<OriginFilter>
              label={i18n.t('app.admin.filters.origin')}
              value={originFilter}
              onChange={(value) =>
                url.update({ origen: value === 'all' ? null : value, pagina: null })
              }
              options={(
                [
                  ['all', i18n.t('app.admin.filters.anyOrigin')],
                  ['event', i18n.t('app.admin.filters.fromEvent')],
                  ['standalone', i18n.t('app.admin.filters.standalone')],
                ] as const
              ).map(([value, label]) => ({
                value,
                label,
                count: searchedTournaments.filter(
                  (tournament) =>
                    (statusFilter === 'all' || tournament.status === statusFilter) &&
                    matchesOrigin(tournament, value),
                ).length,
              }))}
            />
            <FilterSelect<StatusFilter>
              label={i18n.t('app.admin.filters.status')}
              value={statusFilter}
              onChange={(value) =>
                url.update({ estado: value === 'all' ? null : value, pagina: null })
              }
              options={(
                [
                  ['all', i18n.t('app.admin.filters.all')],
                  ['activo', i18n.t('app.admin.filters.active')],
                  ['finalizado', i18n.t('app.admin.filters.finished')],
                ] as const
              ).map(([value, label]) => ({
                value,
                label,
                count: searchedTournaments.filter(
                  (tournament) =>
                    (value === 'all' || tournament.status === value) &&
                    matchesOrigin(tournament, originFilter),
                ).length,
              }))}
            />
          </>
        }
      />
      <AdminTournamentsTable
        tournaments={tournamentPage.rows}
        profilesById={profilesById}
        eventsById={eventsById}
        isSuperAdmin={isSuperAdmin}
        deletingId={deletingId}
        onDelete={onDelete}
        view={tournamentView}
        sort={tournamentSort}
        onSort={(key) =>
          url.update({
            orden: sortParam(
              nextSort(tournamentSort, key, ['participantes', 'rondas', 'fecha']),
              DEFAULT_TOURNAMENT_SORT,
            ),
            pagina: null,
          })
        }
        maxPlayers={maxPlayers}
        onOpenOrganizer={onOpenOrganizer}
      />
      <AdminPagination
        {...tournamentPage}
        total={visibleTournaments.length}
        onPage={(next) => url.update({ pagina: next > 1 ? next : null })}
      />
    </section>
  );
}
