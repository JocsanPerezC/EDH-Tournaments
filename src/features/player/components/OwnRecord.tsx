import { useTranslation } from 'react-i18next';
import { PlayerRecordSkeleton } from '@/components/feedback/Skeleton';
import { Button } from '@/components/ui/button';
import { PlayerHistoryLists } from '@/features/player/components/PlayerHistory';
import { StatisticsLedger } from '@/features/player/components/StatisticsLedger';
import type { PlayerRecord } from '@/features/player/usePlayerRecord';

/** Una pestaña del perfil propio: mientras carga, si falló o con sus datos. */
export function OwnRecord({
  view,
  nickname,
  record,
  onRetry,
}: {
  view: 'statistics' | 'history';
  nickname: string;
  record?: PlayerRecord;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  if (!record) return <PlayerRecordSkeleton label={t('app.common.loading')} />;
  const { statistics, history, events, ...extras } = record;
  if (view === 'history' && history)
    return <PlayerHistoryLists history={history} events={events} />;
  if (view === 'statistics' && statistics)
    return (
      <StatisticsLedger
        name={nickname}
        statistics={statistics}
        history={history ?? []}
        {...extras}
      />
    );
  return (
    <div className="app-inline-error player-dashboard__error" role="alert">
      <span>
        {t(view === 'history' ? 'app.playerHistory.loadFailed' : 'app.playerStatistics.loadFailed')}
      </span>
      <Button
        type="button"
        variant="outline"
        className="app-button app-button--secondary"
        onClick={onRetry}
      >
        {t('app.playerDashboard.retry')}
      </Button>
    </div>
  );
}
