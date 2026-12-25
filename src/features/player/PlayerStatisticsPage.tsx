import { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/state/AuthContext';
import { getUserProfile } from '@/lib/account/userProfile';
import { PublicProfileShare } from '@/features/player/components/PublicProfileShare';
import {
  loadPlayerEvents,
  loadPlayerStatistics,
  loadPlayerTournamentResults,
  loadRecentResults,
  loadPlayerWinMethods,
  loadPlayerWinTimes,
} from '@/data/playerRepository';
import { StatisticsSkeleton } from '@/components/feedback/Skeleton';
import {
  type PlayerStatisticsData,
  StatisticsLedger,
} from '@/features/player/components/StatisticsLedger';

export function PlayerStatisticsPage() {
  const { t } = useTranslation();
  const { user, configured } = useAuth();
  const [loaded, setLoaded] = useState<PlayerStatisticsData>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    let active = true;
    // El historial y la forma reciente son extras: si fallan, el resumen se muestra igual.
    void Promise.all([
      loadPlayerStatistics(),
      loadPlayerTournamentResults().catch(() => []),
      loadRecentResults().catch(() => []),
      loadPlayerWinTimes().catch(() => undefined),
      loadPlayerWinMethods().catch(() => undefined),
      loadPlayerEvents().catch(() => undefined),
    ])
      .then(([statistics, history, recent, winTimes, winMethods, events]) => {
        if (active) setLoaded({ statistics, history, recent, winTimes, winMethods, events });
      })
      .catch((reason) => {
        if (active)
          setError(reason instanceof Error ? reason.message : t('app.playerStatistics.loadFailed'));
      });
    return () => {
      active = false;
    };
  }, [t]);

  return (
    <div className="dashboard-board player-statistics">
      <header className="dashboard-board__header">
        <div>
          <h1 className="flex items-center gap-3">
            <BarChart3 className="size-7 shrink-0 text-accent" aria-hidden="true" />
            {t('app.playerStatistics.title')}
          </h1>
        </div>
        {/* Compartir el perfil público vive aquí: es lo mismo que muestra a otros. */}
        {user && configured && (
          <PublicProfileShare profileId={user.id} nickname={getUserProfile(user).nickname} />
        )}
      </header>
      {!loaded && !error && <StatisticsSkeleton label={t('app.common.loading')} count={7} />}
      {error && (
        <p role="alert" className="text-sm text-danger-text">
          {error}
        </p>
      )}
      {loaded && <StatisticsLedger {...loaded} />}
    </div>
  );
}
