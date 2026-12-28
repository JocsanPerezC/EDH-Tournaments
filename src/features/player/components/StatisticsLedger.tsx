import { formatDuration } from '@/domain/timing';
import { useTranslation } from 'react-i18next';
import type {
  PlayerStatistics,
  PlayerTableStatistics,
  PlayerTournamentResult,
  PlayerWinTimes,
  RecentResult,
} from '@/data/playerRepository';
import type { WinMethodCount } from '@/domain/winMethods';
import { WinMethodBreakdown } from '@/components/tournament/WinMethodBreakdown';
import { CountUp, EmptyMark, KillTally, RoundPips } from '@/components/tournament/BattleGlyphs';

export type PlayerStatisticsData = {
  statistics: PlayerStatistics;
  history: PlayerTournamentResult[];
  recent: RecentResult[];
  /** Puede faltar si la función de Supabase aún no está aplicada. */
  winTimes?: PlayerWinTimes;
  /** Victorias por forma; puede faltar si la migración aún no está aplicada. */
  winMethods?: WinMethodCount[];
  /** Solo en las propias: lo que contó Life Counter en partidas de torneo. */
  table?: PlayerTableStatistics;
};

/** "own": "Mis estadísticas" (tú); "public": el perfil público de otra persona (tercera persona). */
export type LedgerVoice = 'own' | 'public';

/** Resumen visual de un jugador; exportado también para el muestrario. */
export function StatisticsLedger({
  statistics,
  history,
  recent,
  winTimes,
  winMethods = [],
  table,
  voice = 'own',
}: PlayerStatisticsData & { voice?: LedgerVoice }) {
  const { t, i18n } = useTranslation();
  // Los textos que hablan de la persona cambian según de quién son las estadísticas.
  const said = (key: string, options: Record<string, unknown> = {}) =>
    t(
      voice === 'public' ? `app.publicProfile.ledger.${key}` : `app.playerStatistics.${key}`,
      options,
    );
  const decimal = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 });
  const formatDecimal = (value: number) => decimal.format(value);

  if (statistics.tournamentsPlayed === 0) return <LedgerEmpty message={said('empty')} />;

  const decided = statistics.wins + statistics.losses + statistics.draws;
  if (decided === 0 && statistics.roundsPlayed === 0)
    return <LedgerEmpty message={said('noRounds')} />;

  const winRate = decided
    ? Math.round(((statistics.wins + statistics.draws * 0.5) / decided) * 100)
    : 0;
  const perRound = (value: number) =>
    t('app.playerStatistics.perRound', {
      value: formatDecimal(statistics.roundsPlayed ? value / statistics.roundsPlayed : 0),
    });
  const finished = history.filter((entry) => entry.isFinal && entry.roundsPlayed > 0);
  const bestPosition = finished.length
    ? Math.min(...finished.map((entry) => entry.position))
    : undefined;
  const tournamentWins = finished.filter((entry) => entry.position === 1).length;
  const results = [
    { key: 'win', value: statistics.wins, label: t('app.common.wins') },
    { key: 'draw', value: statistics.draws, label: t('app.common.draws') },
    { key: 'loss', value: statistics.losses, label: t('app.common.losses') },
  ] as const;

  return (
    <section className="battle-ledger player-ledger" aria-label={said('title')}>
      <div className="battle-ledger__grid">
        <article className="battle-note player-note--winrate">
          <div className="battle-note__stamp">01 / {t('app.common.winRate')}</div>
          <div className="battle-note__hero-number" title={t('app.common.winRateHelp')}>
            <CountUp value={winRate} />
            <small>%</small>
          </div>
          {decided > 0 ? (
            <>
              <div className="player-results-bar" aria-hidden="true">
                {results.map(
                  (result) =>
                    result.value > 0 && (
                      <span
                        key={result.key}
                        className={`is-${result.key}`}
                        style={{ flexGrow: result.value }}
                      />
                    ),
                )}
              </div>
              <ul className="player-results-legend">
                {results.map((result) => (
                  <li key={result.key} className={`is-${result.key}`}>
                    {result.label} <strong>{result.value}</strong>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <EmptyMark message={said('noRecent')} />
          )}
        </article>

        <article className="battle-note player-note--form">
          <div className="battle-note__stamp">02 / {t('app.playerStatistics.recentForm')}</div>
          {recent.length ? (
            <>
              <ol className="player-form">
                {recent.map((result, index) => (
                  <li
                    key={index}
                    className={`is-${result.outcome}`}
                    title={`${result.tournamentName} · ${t('app.common.round', { number: result.roundNumber })}`}
                  >
                    <span aria-hidden="true">
                      {t(`app.playerStatistics.outcome.${result.outcome}`)}
                    </span>
                    <span className="sr-only">
                      {t(`app.common.${result.outcome}`)}, {result.tournamentName},{' '}
                      {t('app.common.round', { number: result.roundNumber })}
                    </span>
                  </li>
                ))}
              </ol>
              <p>
                {t('app.playerStatistics.lastResult', {
                  tournament: recent[0].tournamentName,
                  round: recent[0].roundNumber,
                })}
              </p>
            </>
          ) : (
            <EmptyMark message={said('noRecent')} />
          )}
        </article>

        <article className="battle-note player-note--tournaments">
          <div className="battle-note__stamp">
            03 / {t('app.playerStatistics.tournamentsPlayed')}
          </div>
          <strong className="battle-score">
            <CountUp value={statistics.tournamentsPlayed} />
          </strong>
          <RoundPips count={statistics.roundsPlayed} />
          <p>{t('app.playerStatistics.roundsPlayedValue', { count: statistics.roundsPlayed })}</p>
        </article>

        <article className="battle-note player-note--points">
          <div className="battle-note__stamp">04 / {t('app.playerStatistics.points')}</div>
          <strong className="battle-score">
            <CountUp value={statistics.points} />
          </strong>
          <p>{perRound(statistics.points)}</p>
        </article>

        <article className="battle-note player-note--kills">
          <div className="battle-note__stamp">05 / {t('app.playerStatistics.kills')}</div>
          <strong className="battle-score">
            <CountUp value={statistics.kills} />
          </strong>
          <KillTally count={statistics.kills} />
          <p>{perRound(statistics.kills)}</p>
        </article>

        <article className="battle-note player-note--best">
          <div className="battle-note__stamp">06 / {t('app.playerStatistics.bestResult')}</div>
          {bestPosition ? (
            <div className="player-best">
              <svg className="battle-crown" viewBox="0 0 72 42" aria-hidden="true">
                <path d="M8 8 22 22 36 5l14 17L64 8l-5 27H13L8 8Z" />
                <path d="M14 39h44" />
              </svg>
              <strong className="battle-score">#{bestPosition}</strong>
              <div>
                <p>
                  {t('app.playerStatistics.bestResultCopy', {
                    wins: tournamentWins,
                    podiums: statistics.podiums,
                  })}
                </p>
                <small>{t('app.playerStatistics.podiumsHelp')}</small>
              </div>
            </div>
          ) : (
            <EmptyMark message={said('noBestResult')} />
          )}
        </article>

        <article className="battle-note player-note--time">
          <div className="battle-note__stamp">07 / {t('app.playerStatistics.winTime')}</div>
          {winTimes?.timedWins && winTimes.averageSeconds !== undefined ? (
            <>
              <strong className="battle-score">
                {formatDuration(winTimes.averageSeconds * 1000)}
              </strong>
              <p>
                {said('winTimeCopy', {
                  fastest: formatDuration((winTimes.fastestSeconds ?? 0) * 1000),
                  count: winTimes.timedWins,
                })}
              </p>
            </>
          ) : (
            <EmptyMark message={said('noWinTime')} />
          )}
        </article>

        {/* Solo si algún organizador registró la forma de victoria en sus torneos. */}
        {winMethods.length > 0 && (
          <article className="battle-note player-note--methods">
            <div className="battle-note__stamp">08 / {said('winMethods')}</div>
            <p>
              {said('winMethodsFavorite', {
                method: t(`app.winMethods.${winMethods[0].method}`).toLocaleLowerCase(),
                wins: winMethods[0].wins,
                count: winMethods.reduce((total, entry) => total + entry.wins, 0),
              })}
            </p>
            <WinMethodBreakdown methods={winMethods} />
          </article>
        )}

        {/* Solo si alguna de sus mesas se jugó con Life Counter. */}
        {table !== undefined && table.games > 0 && (
          <TableNote table={table} number={winMethods.length > 0 ? 9 : 8} decimal={formatDecimal} />
        )}
      </div>
    </section>
  );
}

function TableNote({
  table,
  number,
  decimal,
}: {
  table: PlayerTableStatistics;
  number: number;
  decimal: (value: number) => string;
}) {
  const { t } = useTranslation();
  const facts = [
    table.averageMulligans !== undefined && {
      label: t('app.playerStatistics.tableMulligans'),
      value: decimal(table.averageMulligans),
    },
    table.firstGames > 0 && {
      label: t('app.playerStatistics.tableFirst'),
      value: t('app.playerStatistics.tableFirstValue', {
        wins: table.firstWins,
        games: table.firstGames,
      }),
    },
    table.averageSeconds !== undefined && {
      label: t('app.playerStatistics.tableTime'),
      value: formatDuration(table.averageSeconds * 1000),
    },
    table.outs.length > 0 && {
      label: t('app.playerStatistics.tableOut'),
      value: t(`app.playerStatistics.tableOuts.${table.outs[0].reason}`),
    },
  ].filter((fact) => fact !== false);
  return (
    <article className="battle-note player-note--table">
      <div className="battle-note__stamp">
        0{number} / {t('app.playerStatistics.table')}
      </div>
      <dl className="player-table-facts">
        {facts.map((fact) => (
          <div key={fact.label}>
            <dt>{fact.label}</dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
      </dl>
      <p>{t('app.playerStatistics.tableHelp', { count: table.games })}</p>
    </article>
  );
}

function LedgerEmpty({ message }: { message: string }) {
  return (
    <div className="battle-ledger__empty">
      <svg viewBox="0 0 90 58" aria-hidden="true">
        <path d="M15 46 45 10l30 36M24 46h42M36 34h18" />
      </svg>
      <p>{message}</p>
    </div>
  );
}
