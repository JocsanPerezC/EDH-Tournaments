import { formatDuration } from '@/domain/timing';
import { Skull, Trophy } from 'lucide-react';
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
import { CountUp } from '@/components/tournament/BattleGlyphs';
import { winMethodIcons } from '@/components/tournament/winMethodIcons';
import { StatCard, WinLoss, type CardAbility } from '@/components/decks/StatCard';
import { useArtists } from '@/components/decks/useArtists';
import { profileCommanders, winRate } from '@/domain/publicProfile';
import { CommanderGallery } from '@/features/player/components/CommanderGallery';
import { TableFacts } from '@/features/player/components/TableFacts';
import { RecentHand } from '@/features/player/components/RecentHand';
import { Figure } from '@/features/player/components/Figure';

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
  name,
  statistics,
  history,
  recent,
  winTimes,
  winMethods = [],
  table,
  voice = 'own',
}: PlayerStatisticsData & { name: string; voice?: LedgerVoice }) {
  const { t, i18n } = useTranslation();
  const artists = useArtists(history.map((entry) => entry.deck?.commanderImage));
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

  const rate = winRate(statistics);
  const perRound = (value: number) =>
    t('app.playerStatistics.perRound', {
      value: formatDecimal(statistics.roundsPlayed ? value / statistics.roundsPlayed : 0),
    });
  const commanders = profileCommanders(history);
  const [favorite] = commanders;

  return (
    <section className="player-record" aria-label={said('title')}>
      <StatCard
        name={name}
        type={t('app.playerStatistics.card.type', { format: history[0]?.format || 'Commander' })}
        commander={favorite}
        artist={favorite?.image && artists[favorite.image]}
        abilities={abilities()}
        flavor={
          winTimes?.timedWins && winTimes.averageSeconds !== undefined
            ? said('winTimeCopy', {
                average: formatDuration(winTimes.averageSeconds * 1000),
                fastest: formatDuration((winTimes.fastestSeconds ?? 0) * 1000),
              })
            : undefined
        }
        corner={<WinLoss wins={statistics.wins} losses={statistics.losses} />}
        note={`${t('app.common.draws')}: ${statistics.draws}`}
      />

      <div className="player-record__side">
        <dl className="figures">
          <Figure
            label={t('app.common.winRate')}
            value={
              rate === undefined ? (
                '—'
              ) : (
                <>
                  <CountUp value={rate} />%
                </>
              )
            }
          />
          <Figure
            label={t('app.playerStatistics.points')}
            value={<CountUp value={statistics.points} />}
            note={perRound(statistics.points)}
          />
          <Figure
            label={t('app.playerStatistics.roundsPlayed')}
            value={<CountUp value={statistics.roundsPlayed} />}
          />
          <Figure
            label={t('app.playerStatistics.tournamentsPlayed')}
            value={<CountUp value={statistics.tournamentsPlayed} />}
          />
        </dl>

        {(commanders.length > 0 || voice === 'own') && (
          <section>
            <h3>{t('app.publicProfile.commanders')}</h3>
            {commanders.length > 0 ? (
              <CommanderGallery commanders={commanders} artists={artists} />
            ) : (
              <p>{t('app.playerStatistics.noCommanders')}</p>
            )}
          </section>
        )}

        <section>
          <h3>{t('app.playerStatistics.recentForm')}</h3>
          {recent.length ? (
            <RecentHand recent={recent} history={history} />
          ) : (
            <p>{said('noRecent')}</p>
          )}
        </section>
      </div>

      <div className="player-record__more">
        {/* Solo si algún organizador registró la forma de victoria en sus torneos. */}
        {winMethods.length > 0 && (
          <section>
            <h3>{said('winMethods')}</h3>
            <WinMethodBreakdown methods={winMethods} />
          </section>
        )}

        {/* Solo si alguna de sus mesas se jugó con Life Counter. */}
        {table !== undefined && table.games > 0 && (
          <TableFacts table={table} decimal={formatDecimal} />
        )}
      </div>
    </section>
  );

  /** Las habilidades de la carta: cómo gana, cuánto elimina y hasta dónde llegó. */
  function abilities(): CardAbility[] {
    const finished = history.filter((entry) => entry.isFinal && entry.roundsPlayed > 0);
    const best = Math.min(...finished.map((entry) => entry.position));
    const titles = finished.filter((entry) => entry.position === 1).length;
    const [method] = winMethods;
    return [
      ...(method
        ? [
            {
              icon: winMethodIcons[method.method],
              name: t(`app.winMethods.${method.method}`),
              text: t('app.playerStatistics.card.method', {
                wins: method.wins,
                count: winMethods.reduce((total, entry) => total + entry.wins, 0),
              }),
            },
          ]
        : []),
      {
        icon: Skull,
        name: t('app.playerStatistics.card.hunter'),
        text: t('app.playerStatistics.card.kills', {
          count: statistics.kills,
          rate: perRound(statistics.kills),
        }),
      },
      ...(finished.length
        ? [
            {
              icon: Trophy,
              name: titles
                ? t('app.playerStatistics.card.champion')
                : t('app.playerStatistics.bestResult'),
              text: titles
                ? t('app.playerStatistics.bestResultCopy', {
                    wins: titles,
                    podiums: statistics.podiums,
                  })
                : t('app.playerStatistics.card.position', {
                    position: best,
                    podiums: statistics.podiums,
                  }),
            },
          ]
        : []),
    ];
  }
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
