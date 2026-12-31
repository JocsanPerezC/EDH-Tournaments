import { ChevronRight, Repeat, Scale, ShieldCheck, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CardArt } from '@/components/decks/CardArt';
import { StatCard } from '@/components/decks/StatCard';
import { PublicTournamentLink } from '@/components/tournament/PublicTournamentLink';
import { playerCommander } from '@/domain/commanders';
import { standingPlayers } from '@/domain/pairs';
import type { Champion } from '@/domain/organizerStatistics';

function useChampionText() {
  const { t, i18n } = useTranslation();
  const names = new Intl.ListFormat(i18n.language, { type: 'conjunction' });
  const date = new Intl.DateTimeFormat(i18n.language, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return {
    t,
    namesOf: ({ winners }: Champion) =>
      names.format(winners.flatMap(standingPlayers).map((player) => player.name)),
    dateOf: ({ finishedAt }: Champion) => date.format(new Date(finishedAt)),
  };
}

/** Quien ganó el último torneo, como carta: el arte es el comandante con el que lo ganó. */
export function ChampionCard({
  champion,
  artists,
}: {
  champion: Champion;
  artists: Record<string, string>;
}) {
  const { t, namesOf, dateOf } = useChampionText();
  const { tournament, winners, titles } = champion;
  const [winner] = winners;
  const commander = playerCommander(winner.player);
  return (
    <StatCard
      crown
      name={namesOf(champion)}
      type={
        <PublicTournamentLink to={`/t/${tournament.publicSlug}`} className="champion-link">
          {t('app.organizerStatistics.championType', {
            count: winners.length,
            name: tournament.name,
          })}
        </PublicTournamentLink>
      }
      commander={commander}
      artist={commander?.image && artists[commander.image]}
      abilities={[
        {
          icon: winner.losses ? Scale : ShieldCheck,
          name: t(`app.organizerStatistics.${winner.losses ? 'balance' : 'unbeaten'}`),
          text: t('app.organizerStatistics.balanceCopy', {
            wins: winner.wins,
            draws: winner.draws,
            losses: winner.losses,
          }),
        },
        {
          icon: Sparkles,
          name: t('app.common.points'),
          text: t('app.organizerStatistics.pointsCopy', {
            points: winner.points,
            players: t('app.organizerStatistics.playersUnit', {
              count: tournament.players.length,
            }),
          }),
        },
        // Con varios ganadores no se sabría de quién es la repetición.
        ...(winners.length === 1 && titles > 1
          ? [
              {
                icon: Repeat,
                name: t('app.organizerStatistics.champion'),
                text: `${t('app.organizerStatistics.titles', { count: titles })}.`,
              },
            ]
          : []),
      ]}
      flavor={dateOf(champion)}
      corner="#1"
      note={t('app.playerStatistics.positionOf', { count: tournament.players.length })}
    />
  );
}

/** Los campeones de antes, cada uno con el comandante de ese título. */
export function PreviousChampions({ champions }: { champions: Champion[] }) {
  const { t, namesOf, dateOf } = useChampionText();
  return (
    <section className="player-history" aria-labelledby="organizer-champions-title">
      <h2 id="organizer-champions-title">{t('app.organizerStatistics.previousChampions')}</h2>
      <ol className="champion-notes">
        {champions.map((champion) => {
          const { tournament, winners } = champion;
          const commander = playerCommander(winners[0].player);
          return (
            <li key={tournament.id}>
              <PublicTournamentLink to={`/t/${tournament.publicSlug}`} className="champion-note">
                <CardArt
                  image={commander?.image}
                  alt={commander?.name}
                  owner={winners[0].player.name}
                />
                <span>
                  <strong>{namesOf(champion)}</strong>
                  <span>{tournament.name}</span>
                  <small>
                    {dateOf(champion)} · {t('app.common.pointsShort', { count: winners[0].points })}
                  </small>
                </span>
                <ChevronRight aria-hidden="true" />
              </PublicTournamentLink>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
