import { useTranslation } from 'react-i18next';
import { ArtCredits } from '@/components/decks/ArtCredits';
import { useArtists } from '@/components/decks/useArtists';
import { CountUp, RoundPips } from '@/components/tournament/BattleGlyphs';
import { WinMethodBreakdown } from '@/components/tournament/WinMethodBreakdown';
import { playerCommander } from '@/domain/commanders';
import { organizerStatistics } from '@/domain/organizerStatistics';
import type { Tournament } from '@/domain/types';
import { OrganizerAttendance } from '@/features/dashboard/components/OrganizerAttendance';
import {
  ChampionCard,
  PreviousChampions,
} from '@/features/dashboard/components/OrganizerChampions';
import { OrganizerCommanders } from '@/features/dashboard/components/OrganizerCommanders';
import { OrganizerRegulars } from '@/features/dashboard/components/OrganizerRegulars';

/** Resumen visual de los torneos de un organizador; exportado también para el muestrario. */
export function OrganizerStatisticsLedger({ tournaments }: { tournaments: Tournament[] }) {
  const { t, i18n } = useTranslation();
  const decimal = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 });
  const stats = organizerStatistics(tournaments);
  const [champion, ...previous] = stats.champions;
  const championCommander = playerCommander(champion?.winners[0].player);
  const shown = [
    ...previous.map(({ winners }) => playerCommander(winners[0].player)),
    ...stats.regulars.map((regular) => regular.commander),
    ...stats.commanders,
  ];
  const artists = useArtists([championCommander, ...shown].map((commander) => commander?.image));

  if (tournaments.length === 0)
    return (
      <div className="battle-ledger__empty">
        <svg viewBox="0 0 90 58" aria-hidden="true">
          <path d="M15 46 45 10l30 36M24 46h42M36 34h18" />
        </svg>
        <p>{t('app.organizerStatistics.empty')}</p>
      </div>
    );

  return (
    <section
      className="battle-ledger player-ledger"
      aria-label={t('app.organizerStatistics.title')}
    >
      <div className="battle-ledger__grid">
        <article className="battle-note organizer-note--tournaments">
          <div className="battle-note__stamp">01 / {t('app.organizerStatistics.tournaments')}</div>
          <strong className="battle-score">
            <CountUp value={stats.tournaments} />
          </strong>
          <p>
            {t('app.organizerStatistics.tournamentsCopy', {
              active: stats.active,
              finished: stats.finished,
            })}
          </p>
        </article>
        <article className="battle-note organizer-note--players">
          <div className="battle-note__stamp">02 / {t('app.organizerStatistics.players')}</div>
          <strong className="battle-score">
            <CountUp value={stats.players} />
          </strong>
          <p>{t('app.organizerStatistics.playersCopy')}</p>
        </article>
        <article className="battle-note organizer-note--rounds">
          <div className="battle-note__stamp">03 / {t('app.organizerStatistics.rounds')}</div>
          <strong className="battle-score">
            <CountUp value={stats.rounds} />
          </strong>
          <RoundPips count={stats.rounds} />
        </article>
        <article className="battle-note organizer-note--tables">
          <div className="battle-note__stamp">04 / {t('app.organizerStatistics.tables')}</div>
          <strong className="battle-score">
            <CountUp value={stats.tables} />
          </strong>
          <p>
            {t('app.organizerStatistics.tablesCopy', {
              value: decimal.format(stats.rounds ? stats.tables / stats.rounds : 0),
            })}
          </p>
        </article>
      </div>

      <div className={`card-hero${champion ? '' : ' card-hero--plain'}`}>
        {champion && <ChampionCard champion={champion} artists={artists} />}
        <div className="organizer-statistics__side">
          {previous.length > 0 && <PreviousChampions champions={previous} />}
          {!champion && (
            <section className="player-history" aria-labelledby="organizer-champions-title">
              <h2 id="organizer-champions-title">{t('app.organizerStatistics.champions')}</h2>
              <p className="organizer-statistics__empty">
                {t('app.organizerStatistics.championsEmpty')}
              </p>
            </section>
          )}
          <OrganizerAttendance tournaments={tournaments} />
          <section className="player-history" aria-labelledby="organizer-win-methods-title">
            <h2 id="organizer-win-methods-title">{t('app.organizerStatistics.winMethods')}</h2>
            <p className="organizer-statistics__help">
              {t('app.organizerStatistics.winMethodsHelp')}
            </p>
            {stats.winMethods.length === 0 ? (
              <p className="organizer-statistics__empty">
                {t('app.organizerStatistics.winMethodsEmpty')}
              </p>
            ) : (
              <div className="organizer-statistics__methods">
                <WinMethodBreakdown methods={stats.winMethods} />
              </div>
            )}
          </section>
        </div>
      </div>

      <OrganizerRegulars regulars={stats.regulars} />
      <OrganizerCommanders commanders={stats.commanders} />
      <ArtCredits commanders={shown} artists={artists} />
    </section>
  );
}
