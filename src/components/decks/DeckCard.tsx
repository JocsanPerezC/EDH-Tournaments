import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ColorPips } from '@/components/decks/ColorPips';
import type { PlayerDeck } from '@/domain/types';

/** Un mazo guardado, con el arte de su comandante. `children` son sus acciones. */
export function DeckCard({
  name,
  commander,
  commanderImage,
  colors,
  children,
}: Omit<PlayerDeck, 'url'> & { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <article className="deck-card">
      <div className="deck-card__art">
        {commanderImage ? (
          <img src={commanderImage} alt="" loading="lazy" />
        ) : (
          <span aria-hidden="true">🂠</span>
        )}
      </div>
      <div className="deck-card__body">
        <div className="deck-card__text">
          <h2>{name}</h2>
          <p>
            {commander ?? t('app.decks.noCommander')}
            {commander && <ColorPips colors={colors} />}
          </p>
        </div>
        {children}
      </div>
    </article>
  );
}
