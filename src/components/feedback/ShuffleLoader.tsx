import { useTranslation } from 'react-i18next';
import { CardBack } from '@/components/decks/CardBack';

/** Tres cartas que se barajan mientras llega una pantalla. */
export function ShuffleLoader() {
  const { t } = useTranslation();
  return (
    <div className="shuffle-loader" role="status">
      <div className="shuffle-loader__deck" aria-hidden="true">
        {[0, 1, 2].map((card) => (
          <span key={card} className="card-art card-art--back">
            <CardBack />
          </span>
        ))}
      </div>
      <span>{t('app.common.loading')}</span>
    </div>
  );
}
