import { useTranslation } from 'react-i18next';

/** Victorias, empates y derrotas en tres pastillas. */
export function OutcomeRecord({
  wins,
  draws,
  losses,
}: {
  wins: number;
  draws: number;
  losses: number;
}) {
  const { t } = useTranslation();
  return (
    <span className="player-history__record" role="group" aria-label={t('app.common.outcome')}>
      <span className="is-win">
        {wins}
        {t('app.playerStatistics.outcome.win')}
      </span>
      <span className="is-draw">
        {draws}
        {t('app.playerStatistics.outcome.draw')}
      </span>
      <span className="is-loss">
        {losses}
        {t('app.playerStatistics.outcome.loss')}
      </span>
    </span>
  );
}
