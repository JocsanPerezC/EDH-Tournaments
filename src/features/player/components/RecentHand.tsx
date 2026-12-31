import { useTranslation } from 'react-i18next';
import { CardArt } from '@/components/decks/CardArt';
import type { RecentResult } from '@/data/playerRepository';
import { recentByTournament, type ProfileTournament } from '@/domain/publicProfile';

/**
 * Últimas rondas como cartas, de la más reciente a la más antigua y agrupadas por torneo: de pie
 * si ganó, a medias si empató y girada si perdió.
 */
export function RecentHand({
  recent,
  history,
}: {
  recent: RecentResult[];
  history: ProfileTournament[];
}) {
  const { t, i18n } = useTranslation();
  const date = new Intl.DateTimeFormat(i18n.language, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return (
    <ol className="recent-hand">
      {recentByTournament(recent, history).map(({ name, createdAt, deck, rounds }, group) => (
        <li key={group}>
          <h4>{name}</h4>
          {createdAt && <time dateTime={createdAt}>{date.format(new Date(createdAt))}</time>}
          <ol>
            {rounds.map((result) => (
              <li key={result.roundNumber} className={`is-${result.outcome}`}>
                <span className="recent-hand__card">
                  <CardArt image={deck?.commanderImage} />
                </span>
                <strong>{t(`app.common.${result.outcome}`)}</strong>
                <small>
                  {result.freeTables
                    ? t('app.freeTables.resultTable')
                    : t('app.common.round', { number: result.roundNumber })}
                </small>
              </li>
            ))}
          </ol>
        </li>
      ))}
    </ol>
  );
}
