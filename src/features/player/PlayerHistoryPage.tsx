import { useCallback, useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  loadPlayerEvents,
  loadPlayerTournamentResults,
  type PlayerTournamentResult,
} from '@/data/playerRepository';
import type { PlayerEvent } from '@/domain/eventStandings';
import { ListSkeleton, SkeletonRegion } from '@/components/feedback/Skeleton';
import { Button } from '@/components/ui/button';
import { EventHistory, TournamentHistory } from '@/features/player/components/PlayerHistory';

/** Historial del jugador: todos los eventos y torneos en los que participa su cuenta. */
export function PlayerHistoryPage() {
  const { t } = useTranslation();
  const [loaded, setLoaded] = useState<{
    history: PlayerTournamentResult[];
    events: PlayerEvent[];
  }>();
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    let active = true;
    // Los eventos son un extra: si fallan, los torneos se muestran igual.
    void Promise.all([loadPlayerTournamentResults(), loadPlayerEvents().catch(() => [])])
      .then(([history, events]) => {
        if (active) setLoaded({ history, events });
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => load(), [load]);

  return (
    <div className="dashboard-board">
      <header className="dashboard-board__header">
        <h1 className="flex items-center gap-3">
          <History className="size-7 shrink-0 text-accent" aria-hidden="true" />
          {t('app.shell.history')}
        </h1>
      </header>
      {!loaded && !failed && (
        <SkeletonRegion label={t('app.common.loading')}>
          <ListSkeleton rows={5} />
        </SkeletonRegion>
      )}
      {failed && (
        <div className="app-inline-error player-dashboard__error" role="alert">
          <span>{t('app.playerHistory.loadFailed')}</span>
          <Button
            type="button"
            variant="outline"
            className="app-button app-button--secondary"
            onClick={() => {
              setFailed(false);
              load();
            }}
          >
            {t('app.playerDashboard.retry')}
          </Button>
        </div>
      )}
      {loaded && <PlayerHistoryLists {...loaded} />}
    </div>
  );
}

/** Las listas ya cargadas; exportado también para el muestrario. */
export function PlayerHistoryLists({
  history,
  events,
}: {
  history: PlayerTournamentResult[];
  events: PlayerEvent[];
}) {
  const { t } = useTranslation();
  if (!history.length && !events.length)
    return (
      <div className="app-empty-state">
        <span aria-hidden="true">
          <History />
        </span>
        <p>{t('app.playerHistory.empty')}</p>
        <Button asChild className="app-button app-button--primary">
          <Link to="/unirse">{t('app.playerDashboard.join')}</Link>
        </Button>
      </div>
    );
  return (
    <div className="player-history-lists">
      <EventHistory title={t('app.playerHistory.events')} events={events} />
      <TournamentHistory title={t('app.playerHistory.tournaments')} history={history} />
    </div>
  );
}
