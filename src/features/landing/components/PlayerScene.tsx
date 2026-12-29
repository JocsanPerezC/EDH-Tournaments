import { Minus, Plus, Swords, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { StatCard, WinLoss } from '@/components/decks/StatCard';
import { deckCommander } from '@/domain/commanders';
import { atraxa } from '@/lib/decks/sampleCommanders';

/** Lo que se lleva quien juega: su carta, su mesa y el contador de vidas. */
export function PlayerScene() {
  const { t } = useTranslation();
  return (
    <div
      className="sides-scene sides-player"
      role="img"
      aria-label={t('landing.sides.playerLabel')}
    >
      <StatCard
        name={t('landing.sides.you')}
        heading="h3"
        lazy
        type={t('app.playerStatistics.card.type', { format: 'Commander' })}
        commander={deckCommander(atraxa)}
        artist="Victor Adame Minguez"
        abilities={[
          {
            icon: Swords,
            name: t('landing.sides.cardWins'),
            text: t('landing.sides.cardWinsText'),
          },
          {
            icon: Trophy,
            name: t('app.playerStatistics.card.champion'),
            text: t('app.playerStatistics.card.position', { position: 1, podiums: 4 }),
          },
        ]}
        corner={<WinLoss wins={9} losses={6} />}
        note={`${t('app.common.draws')}: 1`}
      />
      <div className="sides-player__box">
        <small>{t('landing.sides.seat')}</small>
        <strong className="is-number">3</strong>
      </div>
      <div className="sides-player__box">
        <small>{t('landing.sides.life')}</small>
        <span>
          <Minus aria-hidden="true" />
          <strong>40</strong>
          <Plus aria-hidden="true" />
        </span>
      </div>
      <div className="sides-player__box">
        <small>{t('landing.sides.deck')}</small>
        <strong>Atraxa</strong>
        <em>Moxfield</em>
      </div>
    </div>
  );
}
