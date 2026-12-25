import { Link } from 'react-router-dom';
import { CalendarDays, Settings2, Trash2 } from 'lucide-react';
import type { AdminEvent, AdminProfile, AdminTournament } from '@/data/adminRepository';
import { Badge } from '@/components/ui/Badge';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { displayDate } from '@/features/admin/adminFormat';
import type { SortState, TournamentSortKey } from '@/features/admin/adminStats';
import { Organizer, SortHeader, Visibility } from '@/features/admin/components/AdminTable';
import i18n from '@/i18n';

export type TournamentView = 'table' | 'cards';

type Props = {
  tournaments: AdminTournament[];
  profilesById: Map<string, AdminProfile>;
  isSuperAdmin: boolean;
  deletingId?: string;
  onDelete: (tournament: AdminTournament) => void;
  view: TournamentView;
  sort: SortState<TournamentSortKey>;
  onSort: (key: TournamentSortKey) => void;
  /** Mayor cantidad de participantes de toda la lista filtrada (no solo de esta página). */
  maxPlayers: number;
  onOpenOrganizer: (id: string) => void;
  /** Eventos por id, para decir a cuál pertenece cada torneo. */
  eventsById: Map<string, AdminEvent>;
};

function Name({ tournament, linked }: { tournament: AdminTournament; linked: boolean }) {
  return (
    <strong className="admin-table__primary">
      {linked ? (
        <Link className="admin-link" to={`/tournaments/${tournament.id}`}>
          {tournament.name}
        </Link>
      ) : (
        tournament.name
      )}
    </strong>
  );
}

/** Evento al que pertenece el torneo; un torneo suelto no muestra nada. */
function EventName({ event }: { event?: AdminEvent }) {
  return (
    event && (
      <span className="admin-table__event">
        <CalendarDays aria-hidden="true" />
        <span className="sr-only">{i18n.t('app.admin.tournaments.event')}: </span>
        {event.name}
      </span>
    )
  );
}

/** Número de participantes con una barra proporcional al torneo más grande de la lista. */
function Participants({ count, max }: { count: number; max: number }) {
  return (
    <span className="admin-meter">
      <span className="admin-meter__track" aria-hidden="true">
        <span style={{ width: `${(count / max) * 100}%` }} />
      </span>
      <span>{count}</span>
    </span>
  );
}

function Actions({
  tournament,
  isSuperAdmin,
  deletingId,
  onDelete,
  event,
}: Pick<Props, 'isSuperAdmin' | 'deletingId' | 'onDelete'> & {
  tournament: AdminTournament;
  event?: AdminEvent;
}) {
  if (!isSuperAdmin) return <span className="admin-muted">—</span>;
  const deleting = deletingId === tournament.id;
  // La base solo deja borrar sus torneos cuando el organizador ya finalizó el evento.
  const locked = event !== undefined && !event.closed;
  return (
    <ActionMenu
      label={i18n.t('app.common.optionsFor', { name: tournament.name })}
      className="app-button app-button--icon app-button--quiet"
      actions={[
        {
          label: i18n.t('app.admin.manage'),
          icon: Settings2,
          to: `/tournaments/${tournament.id}`,
        },
        {
          label: i18n.t(deleting ? 'app.admin.deleting' : 'app.common.delete'),
          icon: Trash2,
          danger: true,
          disabled: deleting || locked,
          help: locked ? i18n.t('app.admin.tournaments.eventLocked') : undefined,
          onSelect: () => onDelete(tournament),
        },
      ]}
    />
  );
}

export function AdminTournamentsTable({
  tournaments,
  profilesById,
  view,
  sort,
  onSort,
  maxPlayers,
  onOpenOrganizer,
  eventsById,
  ...actions
}: Props) {
  const eventOf = (tournament: AdminTournament) =>
    tournament.eventId ? eventsById.get(tournament.eventId) : undefined;
  const header = (key: TournamentSortKey, label: string) => (
    <SortHeader label={label} sortKey={key} sort={sort} onSort={onSort} />
  );

  if (tournaments.length === 0)
    return <p className="admin-empty">{i18n.t('app.admin.tournaments.empty')}</p>;

  if (view === 'cards')
    return (
      <ul className="admin-cards">
        {tournaments.map((tournament) => (
          <li key={tournament.id}>
            <article className="admin-card">
              <header>
                <span>
                  <Name tournament={tournament} linked={actions.isSuperAdmin} />
                  <span className="admin-table__secondary">
                    {tournament.format} · {displayDate(tournament.createdAt)}
                  </span>
                  <EventName event={eventOf(tournament)} />
                </span>
                <span className="admin-card__tools">
                  <span className="admin-status">
                    <Badge>{tournament.status}</Badge>
                  </span>
                  {actions.isSuperAdmin && (
                    <Actions tournament={tournament} event={eventOf(tournament)} {...actions} />
                  )}
                </span>
              </header>
              <Organizer profile={profilesById.get(tournament.ownerId)} onOpen={onOpenOrganizer} />
              <dl className="admin-card__stats">
                <div>
                  <dt>{i18n.t('app.admin.tournaments.participants')}</dt>
                  <dd>
                    <Participants count={tournament.playerCount} max={maxPlayers} />
                  </dd>
                </div>
                <div>
                  <dt>{i18n.t('app.admin.tournaments.rounds')}</dt>
                  <dd className="tabular-nums">{tournament.roundCount}</dd>
                </div>
                <div>
                  <dt>{i18n.t('app.admin.tournaments.visibility')}</dt>
                  <dd>
                    <Visibility isPublic={tournament.isPublic} />
                  </dd>
                </div>
              </dl>
            </article>
          </li>
        ))}
      </ul>
    );

  return (
    <div className="admin-table-wrap">
      <table className="admin-table min-w-[960px]">
        <thead>
          <tr>
            {header('nombre', i18n.t('app.admin.tournaments.tournament'))}
            {header('organizador', i18n.t('app.admin.tournaments.organizer'))}
            {header('estado', i18n.t('app.common.status'))}
            {header('participantes', i18n.t('app.admin.tournaments.participants'))}
            {header('rondas', i18n.t('app.admin.tournaments.rounds'))}
            {header('fecha', i18n.t('app.admin.tournaments.createdAt'))}
            <th scope="col">{i18n.t('app.admin.tournaments.visibility')}</th>
            <th scope="col" className="is-end">
              <span className="sr-only">{i18n.t('app.common.actions')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {tournaments.map((tournament) => (
            <tr key={tournament.id}>
              <td>
                <Name tournament={tournament} linked={actions.isSuperAdmin} />
                <span className="admin-table__secondary">{tournament.format}</span>
                <EventName event={eventOf(tournament)} />
              </td>
              <td>
                <Organizer
                  profile={profilesById.get(tournament.ownerId)}
                  onOpen={onOpenOrganizer}
                />
              </td>
              <td>
                <span className="admin-status">
                  <Badge>{tournament.status}</Badge>
                </span>
              </td>
              <td>
                <Participants count={tournament.playerCount} max={maxPlayers} />
              </td>
              <td className="tabular-nums">{tournament.roundCount}</td>
              <td className="admin-muted whitespace-nowrap">{displayDate(tournament.createdAt)}</td>
              <td>
                <Visibility isPublic={tournament.isPublic} />
              </td>
              <td className="is-end">
                <Actions tournament={tournament} event={eventOf(tournament)} {...actions} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
