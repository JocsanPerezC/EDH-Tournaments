import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { FilterSelect } from '@/components/ui/FilterControls';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { useAuth } from '@/state/AuthContext';
import type { Player, Tournament } from '@/domain/types';
import {
  adminCache,
  refreshAdminTournaments,
  subscribeAdminTournaments,
} from '@/features/admin/adminCache';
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
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/button';
import { showToast } from '@/components/ui/toast';
import i18n from '@/i18n';
import { field, panel, primary } from '@/components/ui/classes';
import { errorText, remoteMutations, previewMutations } from '@/features/admin/playerMutations';
import { CreatePlayerModal } from '@/features/admin/components/CreatePlayerModal';

type SortKey = 'nombre' | 'torneo';

const SORT_KEYS: SortKey[] = ['nombre', 'torneo'];

// Por torneo: los jugadores de un mismo torneo quedan juntos, en su orden de inscripción.
const DEFAULT_SORT: SortState<SortKey> = { key: 'torneo', direction: 'asc' };

type Row = { tournament: Tournament; player: Player };

export function SuperAdminPlayerManagement({
  search,
  tournamentFilter,
  sortValue,
  page,
  onChange,
  preview,
}: {
  search: string;
  tournamentFilter: string;
  sortValue: string;
  page: number;
  onChange: (changes: Record<string, string | number | null>) => void;
  /** Torneos fijos para el muestrario: no se cargan ni se modifican en Supabase. */
  preview?: Tournament[];
}) {
  const { isSuperAdmin } = useAuth();
  const mutations = preview ? previewMutations : remoteMutations;
  const [tournaments, setTournaments] = useState<Tournament[] | undefined>(
    preview ?? adminCache.tournaments,
  );
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<{ id: string; name: string; error?: string }>();
  const editErrorId = useId();
  const editInput = useRef<HTMLInputElement>(null);
  // Al empezar a editar una fila, el foco va a su campo.
  useEffect(() => {
    if (editing?.id) editInput.current?.focus();
  }, [editing?.id]);

  const load = async () => {
    try {
      setTournaments(await refreshAdminTournaments());
      setError(undefined);
    } catch (reason) {
      setError(errorText(reason, i18n.t('app.admin.players.loadFailed')));
    }
  };
  // En vista previa no se carga ni se recarga nada.
  const reload = preview ? async () => undefined : load;
  useEffect(() => {
    if (preview) return;
    // oxlint-disable-next-line react/set-state-in-effect -- carga asíncrona: el estado cambia al llegar la respuesta.
    void load();
    return subscribeAdminTournaments(setTournaments);
  }, [preview]);
  const closeCreate = useCallback(() => setCreating(false), []);

  const rows: Row[] = (tournaments ?? []).flatMap((tournament) =>
    tournament.players.filter((player) => player.active).map((player) => ({ tournament, player })),
  );
  const searched = rows.filter(({ player, tournament }) =>
    `${player.name} ${tournament.name}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
  );
  const tournamentId = tournaments?.some((tournament) => tournament.id === tournamentFilter)
    ? tournamentFilter
    : '';
  const filtered = searched.filter(
    ({ tournament }) => !tournamentId || tournament.id === tournamentId,
  );
  const sort = parseSort(sortValue, SORT_KEYS, DEFAULT_SORT);
  const sorted = sortRows(filtered, sort, ({ player, tournament }, key) =>
    key === 'nombre' ? player.name : tournament.name,
  );
  const current = paginate(sorted, page);
  const tournamentsWithPlayers = (tournaments ?? [])
    .map((tournament) => ({
      tournament,
      count: searched.filter((row) => row.tournament.id === tournament.id).length,
    }))
    .filter((item) => item.count > 0 || item.tournament.id === tournamentId)
    .sort((a, b) => a.tournament.name.localeCompare(b.tournament.name));

  const save = async (event: FormEvent, player: Player) => {
    event.preventDefault();
    if (!editing) return;
    const name = editing.name.trim();
    if (!name) {
      setEditing({ ...editing, error: i18n.t('app.admin.players.nameRequired') });
      return;
    }
    setBusy(true);
    try {
      await mutations.persist({ ...player, name });
      await reload();
      setEditing(undefined);
      showToast(i18n.t('app.admin.players.updated'));
    } catch (reason) {
      setEditing({
        ...editing,
        error: errorText(reason, i18n.t('app.admin.players.updateFailed')),
      });
    } finally {
      setBusy(false);
    }
  };
  const remove = async (player: Player) => {
    if (!window.confirm(i18n.t('app.admin.players.deleteConfirm', { name: player.name }))) return;
    setBusy(true);
    try {
      await mutations.remove(player.id);
      await reload();
      showToast(i18n.t('app.admin.players.deleted'));
    } catch (reason) {
      setError(errorText(reason, i18n.t('app.admin.players.deleteFailed')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`${panel} admin-panel`}>
      {!isSuperAdmin && (
        <p className="admin-players__note">{i18n.t('app.admin.players.description')}</p>
      )}
      <AdminToolbar
        search={search}
        onSearch={(value) => onChange({ q: value, pagina: null })}
        searchLabel={i18n.t('app.admin.players.search')}
        total={
          filtered.length === rows.length
            ? i18n.t('app.admin.total', { count: rows.length })
            : i18n.t('app.admin.shownOfTotal', { shown: filtered.length, total: rows.length })
        }
        actions={
          <>
            <FilterSelect<string>
              label={i18n.t('app.admin.players.filterTournament')}
              value={tournamentId}
              onChange={(value) => onChange({ torneo: value || null, pagina: null })}
              options={[
                {
                  value: '',
                  label: i18n.t('app.admin.players.allTournaments'),
                  count: searched.length,
                },
                ...tournamentsWithPlayers.map(({ tournament, count }) => ({
                  value: tournament.id,
                  label: tournament.name,
                  count,
                })),
              ]}
            />
            {isSuperAdmin && (
              <Button
                type="button"
                className={primary}
                disabled={!tournaments?.length}
                onClick={() => setCreating(true)}
              >
                <Plus size={16} aria-hidden="true" />
                {i18n.t('app.admin.players.create')}
              </Button>
            )}
          </>
        }
      />
      {error && <p className="app-inline-error m-5">{error}</p>}
      {!tournaments && !error && (
        <p className="admin-empty">{i18n.t('app.admin.detail.loading')}</p>
      )}
      {tournaments && (
        <>
          <div className="admin-table-wrap">
            <table className="admin-table min-w-[640px]">
              <thead>
                <tr>
                  <SortHeader
                    label={i18n.t('app.common.name')}
                    sortKey="nombre"
                    sort={sort}
                    onSort={(key) =>
                      onChange({
                        orden: sortParam(nextSort(sort, key, []), DEFAULT_SORT),
                        pagina: null,
                      })
                    }
                  />
                  <SortHeader
                    label={i18n.t('app.admin.tournaments.tournament')}
                    sortKey="torneo"
                    sort={sort}
                    onSort={(key) =>
                      onChange({
                        orden: sortParam(nextSort(sort, key, []), DEFAULT_SORT),
                        pagina: null,
                      })
                    }
                  />
                  {isSuperAdmin && (
                    <th scope="col" className="is-end">
                      <span className="sr-only">{i18n.t('app.common.actions')}</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {current.rows.map(({ tournament, player }) => {
                  const isEditing = editing?.id === player.id;
                  const linked = Boolean(player.profileId);
                  return (
                    <tr key={player.id}>
                      <td>
                        {isEditing ? (
                          <form
                            id={`player-${player.id}`}
                            noValidate
                            onSubmit={(event) => void save(event, player)}
                          >
                            <input
                              ref={editInput}
                              className={`${field} admin-players__input`}
                              value={editing.name}
                              aria-label={i18n.t('app.admin.players.editName', {
                                name: player.name,
                              })}
                              aria-invalid={Boolean(editing.error)}
                              aria-describedby={editing.error ? editErrorId : undefined}
                              onChange={(event) =>
                                setEditing({ id: player.id, name: event.target.value })
                              }
                              onKeyDown={(event) => {
                                if (event.key === 'Escape') setEditing(undefined);
                              }}
                            />
                            {editing.error && (
                              <p id={editErrorId} className="app-field-error">
                                {editing.error}
                              </p>
                            )}
                          </form>
                        ) : (
                          <span className="admin-account">
                            <Avatar
                              name={player.name}
                              src={player.avatarUrl}
                              className="admin-account__avatar"
                            />
                            <span>
                              <strong>{player.name}</strong>
                              {linked && <small>{i18n.t('app.admin.players.linked')}</small>}
                            </span>
                          </span>
                        )}
                      </td>
                      <td>
                        {isSuperAdmin ? (
                          <Link className="admin-link" to={`/tournaments/${tournament.id}`}>
                            {tournament.name}
                          </Link>
                        ) : (
                          tournament.name
                        )}
                      </td>
                      {isSuperAdmin && (
                        <td className="is-end">
                          <div className="admin-actions">
                            {isEditing ? (
                              <>
                                <Button
                                  type="submit"
                                  form={`player-${player.id}`}
                                  size="sm"
                                  disabled={busy}
                                  className={primary}
                                >
                                  {i18n.t('app.common.save')}
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="app-button app-button--secondary"
                                  onClick={() => setEditing(undefined)}
                                >
                                  {i18n.t('app.common.cancel')}
                                </Button>
                              </>
                            ) : (
                              <ActionMenu
                                label={i18n.t('app.common.optionsFor', { name: player.name })}
                                className="app-button app-button--icon app-button--quiet"
                                actions={[
                                  {
                                    label: i18n.t('app.common.edit'),
                                    icon: Pencil,
                                    disabled: busy || linked,
                                    help: linked
                                      ? i18n.t('app.admin.players.linkedHelp')
                                      : undefined,
                                    onSelect: () =>
                                      setEditing({ id: player.id, name: player.name }),
                                  },
                                  {
                                    label: i18n.t('app.common.delete'),
                                    icon: Trash2,
                                    danger: true,
                                    disabled: busy,
                                    onSelect: () => void remove(player),
                                  },
                                ]}
                              />
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
                {current.rows.length === 0 && (
                  <tr>
                    <td colSpan={isSuperAdmin ? 3 : 2} className="admin-muted">
                      {i18n.t('app.admin.players.empty')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <AdminPagination
            {...current}
            total={sorted.length}
            onPage={(next) => onChange({ pagina: next > 1 ? next : null })}
          />
        </>
      )}
      {creating && tournaments && (
        <CreatePlayerModal
          tournaments={[...tournaments].sort((a, b) => a.name.localeCompare(b.name))}
          initialTournamentId={tournamentId}
          insert={mutations.insert}
          onClose={closeCreate}
          onCreated={reload}
        />
      )}
    </section>
  );
}
