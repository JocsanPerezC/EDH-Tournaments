import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CalendarDays,
  CalendarPlus,
  ChevronDown,
  LayoutDashboard,
  Plus,
  Trophy,
} from 'lucide-react';
import { Notice } from '@/components/feedback/Notice';
import { FocusCardSkeleton, ListSkeleton } from '@/components/feedback/Skeleton';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { primary } from '@/components/ui/classes';
import { listEvents } from '@/data/eventRepository';
import { eventAgenda, hasStarted, type EventSeries } from '@/domain/events';
import { finishedAt } from '@/domain/tournamentDates';
import type { Tournament } from '@/domain/types';
import {
  secondary,
  LiveCard,
  NextCard,
  LastResult,
  FirstSteps,
} from '@/features/dashboard/components/OrganizerHomeCards';
import { supabaseConfigured } from '@/lib/supabase/client';
import { Week } from '@/features/dashboard/components/OrganizerWeek';

/**
 * Inicio del organizador: arriba lo que toca ahora (torneos activos o la próxima fecha) y debajo
 * la semana de sus eventos y el último resultado. `events` fijo solo se usa en el muestrario.
 */
export function OrganizerHome({
  tournaments,
  ready,
  remoteError,
  events: preset,
}: {
  tournaments: Tournament[];
  ready: boolean;
  remoteError?: string;
  events?: EventSeries[];
}) {
  const { t } = useTranslation();
  const [loaded, setLoaded] = useState<EventSeries[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (preset || !ready) return;
    let live = true;
    void listEvents(tournaments)
      .then((items) => {
        if (!live) return;
        setLoaded(items);
        setFailed(false);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [preset, ready, tournaments]);
  const events = preset ?? loaded;

  // Primero los que ya se están jugando; después, los más recientes.
  const active = tournaments
    .filter((tournament) => tournament.status === 'activo')
    .sort(
      (a, b) =>
        Number(hasStarted(b)) - Number(hasStarted(a)) || b.createdAt.localeCompare(a.createdAt),
    );
  const last = tournaments
    .filter((tournament) => tournament.status === 'finalizado')
    .sort((a, b) => finishedAt(b).localeCompare(finishedAt(a)))[0];
  const agenda = events ? eventAgenda(events) : [];
  // Lo que ya está en la tarjeta de arriba no se repite en la lista.
  const next = active.length ? undefined : agenda[0];
  const shown = agenda.filter(
    (item) => item !== next && !item.event.activeDates.includes(item.date),
  );
  const loading = !ready || (!events && !failed);
  const isNew = !loading && !failed && !tournaments.length && !events?.length;

  return (
    <div className="dashboard-board home">
      <header className="dashboard-board__header home__header">
        <h1 className="flex items-center gap-3">
          <LayoutDashboard className="size-7 shrink-0 text-accent" aria-hidden="true" />
          {t('app.shell.home')}
        </h1>
        {/* Con sesión, Crear está en el menú; sin ella (modo demo) no hay menú. */}
        {!supabaseConfigured && (
          <ActionMenu
            label={t('app.organizerDashboard.create')}
            className={active.length ? secondary : primary}
            trigger={
              <>
                <Plus size={18} aria-hidden="true" />
                {t('app.organizerDashboard.create')}
                <ChevronDown size={16} aria-hidden="true" />
              </>
            }
            actions={[
              {
                label: t('app.organizerDashboard.createTournament'),
                icon: Trophy,
                to: '/tournaments/new',
              },
              { label: t('app.eventFields.create'), icon: CalendarPlus, to: '/eventos/nuevo' },
            ]}
          />
        )}
      </header>
      {remoteError && <Notice error>{remoteError}</Notice>}
      {!ready || (!active.length && loading) ? (
        <FocusCardSkeleton label={t('app.dashboard.loading')} />
      ) : active.length ? (
        <div className="home__live">
          {active.map((tournament, index) => (
            <LiveCard
              key={tournament.id}
              tournament={tournament}
              event={events?.find((event) => event.id === tournament.eventId)}
              main={index === 0}
            />
          ))}
        </div>
      ) : next ? (
        <NextCard item={next} />
      ) : isNew ? (
        <FirstSteps />
      ) : (
        <section className="home-card is-main">
          <div className="home-card__body">
            <h2>{t('app.organizerDashboard.noActiveTitle')}</h2>
            <p className="home-card__note">{t('app.organizerDashboard.noActiveDescription')}</p>
          </div>
        </section>
      )}
      {ready && !isNew && (
        <div className={'home__more' + (last ? '' : ' is-single')}>
          {failed ? (
            <Notice error>{t('app.events.failed')}</Notice>
          ) : !events ? (
            <ListSkeleton />
          ) : events.length ? (
            <Week agenda={agenda} shown={shown} />
          ) : (
            <section className="app-panel home-week">
              <h2>{t('app.organizerDashboard.week')}</h2>
              <p>{t('app.events.intro')}</p>
              <div>
                <Link className={secondary} to="/eventos/nuevo">
                  <CalendarDays size={16} aria-hidden="true" />
                  {t('app.eventFields.create')}
                </Link>
              </div>
            </section>
          )}
          {last && <LastResult tournament={last} />}
        </div>
      )}
    </div>
  );
}
