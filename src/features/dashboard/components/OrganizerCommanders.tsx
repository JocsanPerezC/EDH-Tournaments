import { useTranslation } from 'react-i18next';
import { CardArt } from '@/components/decks/CardArt';
import { ColorPips } from '@/components/decks/ColorPips';
import type { CommanderStatistic } from '@/domain/organizerStatistics';
import { OutcomeRecord } from '@/features/dashboard/components/OutcomeRecord';

/** Cuántos van en grande; los demás quedan debajo, más pequeños. */
const LEADERS = 3;

/** Los comandantes más jugados: el primero manda y dos lo acompañan. */
export function OrganizerCommanders({ commanders }: { commanders: CommanderStatistic[] }) {
  const { t } = useTranslation();
  const card = (commander: CommanderStatistic) => (
    <li key={commander.name}>
      <CardArt image={commander.image} />
      <div>
        <strong className="commander-ranking__rate" title={t('app.common.winRateHelp')}>
          {commander.winRate === undefined ? '—' : `${commander.winRate}%`}
          <span className="sr-only"> {t('app.common.winRate')}</span>
        </strong>
        <h3>{commander.name}</h3>
        <ColorPips colors={commander.colors} symbols />
        <p>
          {t('app.organizerStatistics.registrations', { count: commander.registrations })} ·{' '}
          {t('app.organizerStatistics.tablesUnit', { count: commander.tables })}
        </p>
        {commander.winMethod && (
          <p>
            {t('app.organizerStatistics.commanderMethod', {
              wins: commander.winMethod.wins,
              count: commander.winMethod.total,
              by: t(`app.winMethods.by.${commander.winMethod.method}`),
            })}
          </p>
        )}
        <OutcomeRecord {...commander} />
      </div>
    </li>
  );
  return (
    <section className="player-history" aria-labelledby="organizer-commanders-title">
      <h2 id="organizer-commanders-title">{t('app.organizerStatistics.commanders')}</h2>
      <p className="organizer-statistics__help">{t('app.organizerStatistics.commandersHelp')}</p>
      {commanders.length === 0 ? (
        <p className="organizer-statistics__empty">
          {t('app.organizerStatistics.commandersEmpty')}
        </p>
      ) : (
        <>
          <ol className="commander-ranking">{commanders.slice(0, LEADERS).map(card)}</ol>
          {commanders.length > LEADERS && (
            <ol className="commander-ranking commander-ranking--rest" start={LEADERS + 1}>
              {commanders.slice(LEADERS).map(card)}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
