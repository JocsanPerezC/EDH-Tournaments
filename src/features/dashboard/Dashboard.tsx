import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useMemo, useState } from 'react';
import { useTournaments } from '@/state/TournamentContext';
import { useAuth } from '@/state/AuthContext';
import { PlayerDashboard } from '@/features/player/PlayerDashboard';
import { useEventNames } from '@/features/dashboard/useEventNames';
import { useVenueNames } from '@/features/dashboard/useVenueNames';
import { tournamentImage, type Tournament } from '@/domain/types';
import {
  Archive,
  BadgeCheck,
  CalendarDays,
  CircleHelp,
  Inbox,
  MapPin,
  Play,
  Plus,
  Table,
  Trophy,
  Users,
} from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/Badge';
import { Notice } from '@/components/feedback/Notice';
import { TicketGridSkeleton } from '@/components/feedback/Skeleton';
import { FilterMenu } from '@/components/ui/FilterMenu';
import { SearchField } from '@/components/ui/FilterControls';
import { OrganizerHome } from '@/features/dashboard/components/OrganizerHome';
import i18n from '@/i18n';

import { Layout } from '@/components/layout/Layout';
import { primary } from '@/components/ui/classes';

export function Dashboard({ view = 'home' }: { view?: 'home' | 'tournaments' }) {
  const { configured, isAdmin, isPlayer, user, loading } = useAuth();
  if (configured && !loading && !user) return <Navigate to="/login" replace />;
  if (isAdmin) return <Navigate to="/admin" replace />;
  if (isPlayer)
    return (
      <Layout>
        <PlayerDashboard />
      </Layout>
    );
  return (
    <Layout>
      <OrganizerDashboard view={view} />
    </Layout>
  );
}

/** Fecha de creación del torneo, con el día de la semana (p. ej. "sáb, 24 oct 2026"). */
const createdOn = (tournament: Tournament) =>
  i18n.t('app.dashboard.createdOn', {
    date: new Intl.DateTimeFormat(i18n.language.startsWith('en') ? 'en-US' : 'es-CR', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(tournament.createdAt)),
  });

function OrganizerDashboard({ view }: { view: 'home' | 'tournaments' }) {
  const { tournaments, ready, remoteError } = useTournaments();
  const { user, configured } = useAuth();
  const [showTournamentGuide, setShowTournamentGuide] = useState(false);
  const ownerId = configured ? user?.id : 'local-organizer';
  const own = useMemo(
    () => tournaments.filter((tournament) => tournament.ownerId === ownerId),
    [tournaments, ownerId],
  );
  return (
    <div>
      {view === 'home' ? (
        <OrganizerHome tournaments={own} ready={ready} remoteError={remoteError} />
      ) : (
        <TournamentCatalog tournaments={own} ready={ready} remoteError={remoteError} />
      )}
      <Button
        type="button"
        variant="outline"
        className="tournament-guide-button"
        aria-label={i18n.t('app.tournamentGuide.open')}
        onClick={() => setShowTournamentGuide(true)}
      >
        <CircleHelp size={20} aria-hidden />
        <span>{i18n.t('app.tournamentGuide.open')}</span>
      </Button>
      {showTournamentGuide && (
        <Modal
          title={i18n.t('app.tournamentGuide.title')}
          description={i18n.t('app.tournamentGuide.description')}
          dialogClassName="tournament-guide-dialog"
          onClose={() => setShowTournamentGuide(false)}
        >
          <ul className="tournament-guide__list">
            <li className="tournament-guide__item">
              <span className="tournament-guide__icon">
                <Users size={18} aria-hidden />
              </span>
              <div>
                <h3>{i18n.t('app.tournamentGuide.manualPlayers.title')}</h3>
                <p>{i18n.t('app.tournamentGuide.manualPlayers.description')}</p>
              </div>
            </li>
            <li className="tournament-guide__item">
              <span className="tournament-guide__icon">
                <BadgeCheck size={18} aria-hidden />
              </span>
              <div>
                <h3>{i18n.t('app.tournamentGuide.accountPlayers.title')}</h3>
                <p>{i18n.t('app.tournamentGuide.accountPlayers.description')}</p>
              </div>
            </li>
            <li className="tournament-guide__item">
              <span className="tournament-guide__icon">
                <Table size={18} aria-hidden />
              </span>
              <div>
                <h3>{i18n.t('app.tournamentGuide.rounds.title')}</h3>
                <p>{i18n.t('app.tournamentGuide.rounds.description')}</p>
              </div>
            </li>
            <li className="tournament-guide__item">
              <span className="tournament-guide__icon">
                <Trophy size={18} aria-hidden />
              </span>
              <div>
                <h3>{i18n.t('app.tournamentGuide.standings.title')}</h3>
                <p>{i18n.t('app.tournamentGuide.standings.description')}</p>
              </div>
            </li>
          </ul>
          <div className="mt-5 flex justify-end">
            <Button type="button" className={primary} onClick={() => setShowTournamentGuide(false)}>
              {i18n.t('app.tournamentGuide.close')}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function TournamentCatalog({
  tournaments: ownTournaments,
  ready,
  remoteError,
}: {
  tournaments: Tournament[];
  ready: boolean;
  remoteError?: string;
}) {
  const { configured } = useAuth();
  const eventNames = useEventNames(ownTournaments);
  const venueName = useVenueNames(ownTournaments);
  const eventName = (tournament: Tournament) =>
    tournament.eventId ? eventNames?.get(tournament.eventId) : undefined;
  // Búsqueda y filtros de "Mis torneos", en la URL para que sobrevivan a recargar.
  const [params, setParams] = useSearchParams();
  const search = params.get('q') ?? '';
  const statusParam = params.get('estado');
  const status = statusParam === 'activo' || statusParam === 'finalizado' ? statusParam : '';
  const formatKey = (format: string) => format.trim().toLocaleLowerCase();
  const setFilter = (name: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true },
    );
  const searched = ownTournaments.filter((tournament) =>
    `${tournament.name} ${tournament.format} ${eventName(tournament) ?? ''} ${venueName(tournament) ?? ''}`
      .toLocaleLowerCase()
      .includes(search.trim().toLocaleLowerCase()),
  );
  // Formatos de sus torneos, sin distinguir mayúsculas; se muestra la primera escritura.
  const formats = [
    ...new Map(
      ownTournaments.map((tournament) => [formatKey(tournament.format), tournament.format.trim()]),
    ),
  ].sort((a, b) => a[1].localeCompare(b[1]));
  const formatParam = params.get('formato') ?? '';
  const format = formats.some(([key]) => key === formatParam) ? formatParam : '';
  const oldestFirst = params.get('orden') === 'antiguos';
  const visibleTournaments = searched
    .filter(
      (tournament) =>
        (!status || tournament.status === status) &&
        (!format || formatKey(tournament.format) === format),
    )
    .sort((a, b) =>
      oldestFirst ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt),
    );
  const filtering = Boolean(search || status || format);
  return (
    <div className="dashboard-board organizer-dashboard">
      <header className="dashboard-board__header">
        <h1 className="flex items-center gap-3">
          <Trophy className="size-7 shrink-0 text-accent" aria-hidden="true" />
          {i18n.t('app.dashboard.title')}
        </h1>
        {!configured && (
          <Link className="app-button app-button--secondary" to="/eventos">
            {i18n.t('app.events.mine')}
          </Link>
        )}
        <Button asChild className={primary}>
          <Link to="/tournaments/new">
            <Plus aria-hidden />
            {i18n.t('app.dashboard.newTournament')}
          </Link>
        </Button>
      </header>
      {remoteError && (
        <div className="mb-4">
          <Notice error>{remoteError}</Notice>
        </div>
      )}
      <section className="dashboard-shelf organizer-dashboard__catalog">
        {/* El título visible ya es el h1; el h2 queda para la estructura de encabezados. */}
        <h2 className="sr-only">{i18n.t('app.dashboard.title')}</h2>
        {ownTournaments.length > 0 && (
          <div className="dashboard-filters">
            <SearchField
              value={search}
              onChange={(value) => setFilter('q', value)}
              label={i18n.t('app.dashboard.filters.search')}
            />
            <div className="dashboard-filters__end">
              <span className="dashboard-filters__total" aria-live="polite">
                {filtering
                  ? i18n.t('app.dashboard.filters.shown', {
                      shown: visibleTournaments.length,
                      total: ownTournaments.length,
                    })
                  : i18n.t('app.dashboard.filters.total', { count: ownTournaments.length })}
              </span>
              <FilterMenu
                label={i18n.t('app.dashboard.filters.menu')}
                active={Boolean(status || format || oldestFirst)}
                clearLabel={i18n.t('app.dashboard.filters.clear')}
                onClear={() => setParams(search ? { q: search } : {}, { replace: true })}
                groups={[
                  {
                    name: 'estado',
                    label: i18n.t('app.dashboard.filters.status'),
                    value: status,
                    onChange: (value) => setFilter('estado', value),
                    options: [
                      {
                        value: '',
                        label: i18n.t('app.dashboard.filters.allStatuses'),
                        count: searched.filter(
                          (tournament) => !format || formatKey(tournament.format) === format,
                        ).length,
                      },
                      ...(['activo', 'finalizado'] as const).map((value) => ({
                        value,
                        label: i18n.t(
                          value === 'activo' ? 'app.dashboard.active' : 'app.dashboard.finished',
                        ),
                        count: searched.filter(
                          (tournament) =>
                            tournament.status === value &&
                            (!format || formatKey(tournament.format) === format),
                        ).length,
                      })),
                    ],
                  },
                  // El formato solo aparece si hay torneos de más de un formato.
                  ...(formats.length > 1
                    ? [
                        {
                          name: 'formato',
                          label: i18n.t('app.dashboard.filters.format'),
                          value: format,
                          onChange: (value: string) => setFilter('formato', value),
                          options: [
                            {
                              value: '',
                              label: i18n.t('app.dashboard.filters.allFormats'),
                              count: searched.filter(
                                (tournament) => !status || tournament.status === status,
                              ).length,
                            },
                            ...formats.map(([key, label]) => ({
                              value: key,
                              label,
                              count: searched.filter(
                                (tournament) =>
                                  formatKey(tournament.format) === key &&
                                  (!status || tournament.status === status),
                              ).length,
                            })),
                          ],
                        },
                      ]
                    : []),
                  {
                    name: 'orden',
                    label: i18n.t('app.dashboard.filters.sort'),
                    value: oldestFirst ? 'antiguos' : '',
                    onChange: (value) => setFilter('orden', value),
                    options: [
                      { value: '', label: i18n.t('app.dashboard.filters.newest') },
                      { value: 'antiguos', label: i18n.t('app.dashboard.filters.oldest') },
                    ],
                  },
                ]}
              />
            </div>
          </div>
        )}
        {!ready ? (
          <TicketGridSkeleton label={i18n.t('app.dashboard.loading')} />
        ) : ownTournaments.length === 0 ? (
          <div className="app-empty-state">
            <span>
              <Inbox aria-hidden />
            </span>
            <p>{i18n.t('app.dashboard.noTournaments')}</p>
          </div>
        ) : filtering && visibleTournaments.length === 0 ? (
          <div className="app-empty-state">
            <span>
              <Inbox aria-hidden />
            </span>
            <p>{i18n.t('app.dashboard.filters.noMatches')}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="app-button app-button--secondary"
              onClick={() => setParams({}, { replace: true })}
            >
              {i18n.t('app.dashboard.filters.clear')}
            </Button>
          </div>
        ) : (
          (['activo', 'finalizado'] as const).map((shelfStatus) => {
            const sectionTournaments = visibleTournaments.filter(
              (tournament) => tournament.status === shelfStatus,
            );
            if (!sectionTournaments.length) return null;
            const SectionIcon = shelfStatus === 'activo' ? Play : Archive;
            return (
              <section key={shelfStatus} className="dashboard-shelf">
                <header>
                  <span>
                    <SectionIcon size={14} aria-hidden />
                  </span>
                  <h3>
                    {shelfStatus === 'activo'
                      ? i18n.t('app.dashboard.active')
                      : i18n.t('app.dashboard.finished')}
                  </h3>
                </header>
                <div className="dashboard-shelf__grid">
                  {sectionTournaments.map((tournament) => (
                    <article key={tournament.id} className="tournament-ticket">
                      <Link
                        to={`/tournaments/${tournament.id}`}
                        className="tournament-ticket__link"
                      >
                        {tournamentImage(tournament) && (
                          <img
                            className="tournament-ticket__image"
                            src={tournamentImage(tournament)}
                            alt=""
                            loading="lazy"
                          />
                        )}
                        <div className="tournament-ticket__top">
                          <strong>{tournament.name}</strong>
                          <Badge>{tournament.status}</Badge>
                        </div>
                        <span className="tournament-date">
                          <CalendarDays aria-hidden="true" />
                          {createdOn(tournament)}
                        </span>
                        {venueName(tournament) && (
                          <span className="tournament-date">
                            <MapPin aria-hidden="true" />
                            <span className="sr-only">{i18n.t('app.venues.where')}: </span>
                            {venueName(tournament)}
                          </span>
                        )}
                        {eventName(tournament) && (
                          <span className="tournament-date tournament-ticket__event">
                            <Trophy aria-hidden="true" />
                            <span className="sr-only">{i18n.t('app.dashboard.event')}: </span>
                            {eventName(tournament)}
                          </span>
                        )}
                      </Link>
                    </article>
                  ))}
                </div>
              </section>
            );
          })
        )}
      </section>
    </div>
  );
}
