import { useTranslation } from 'react-i18next';
import { CardArt } from '@/components/decks/CardArt';
import { ColorPips } from '@/components/decks/ColorPips';
import type { ProfileCommander } from '@/domain/publicProfile';

/** Los comandantes con los que jugó, con su arte y su win rate. */
export function CommanderGallery({
  commanders,
  artists,
}: {
  commanders: ProfileCommander[];
  artists: Record<string, string>;
}) {
  const { t } = useTranslation();
  const outcome = (key: 'win' | 'draw' | 'loss') => t(`app.playerStatistics.outcome.${key}`);
  return (
    <ul className="commander-gallery">
      {commanders.map((commander) => (
        <li key={commander.name}>
          <CardArt image={commander.image} />
          <div>
            <strong title={t('app.common.winRateHelp')}>
              {commander.winRate === undefined ? '—' : `${commander.winRate}%`}
              <span className="sr-only"> {t('app.common.winRate')}</span>
            </strong>
            <h4>{commander.name}</h4>
            <ColorPips colors={commander.colors} symbols />
            <p>
              {t('app.publicProfile.tournamentsUnit', { count: commander.tournaments })}:{' '}
              {commander.wins}
              {outcome('win')} {commander.draws}
              {outcome('draw')} {commander.losses}
              {outcome('loss')}
            </p>
            {commander.image && (
              <small>
                {t('app.playerStatistics.card.artist', {
                  artist: artists[commander.image] ?? 'Scryfall',
                })}
              </small>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
