import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Store } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { foreignCountry } from '@/domain/countries';
import { venueArea, type SimilarVenue } from '@/domain/venues';

/** «¿Es esta sede?»: las que ya existen y se parecen a la que se está agregando. */
export function SimilarVenues({
  venues,
  disabled,
  onAsk,
  onDiscard,
  ref,
}: {
  venues: SimilarVenue[];
  disabled?: boolean;
  onAsk: (venue: SimilarVenue) => void;
  onDiscard: () => void;
  ref?: Ref<HTMLElement>;
}) {
  const { t, i18n } = useTranslation();
  if (!venues.length) return null;
  const title = t(venues.length === 1 ? 'app.venues.sharing.one' : 'app.venues.sharing.many');
  return (
    <section className="similar-venues" ref={ref} tabIndex={-1} aria-label={title}>
      <h3>{title}</h3>
      <p>{t('app.venues.sharing.help')}</p>
      <ul>
        {venues.map((venue) => (
          <li key={venue.id}>
            <div className="similar-venues__place">
              <span className="venue-card__icon" aria-hidden="true">
                {venue.imageUrl ? <img src={venue.imageUrl} alt="" /> : <Store size={20} />}
              </span>
              <p>
                <strong>{venue.name}</strong>
                <span>{venueArea(venue, foreignCountry(venue, i18n.language))}</span>
                <span>{t('app.venues.sharing.by', { name: venue.ownerName })}</span>
              </p>
            </div>
            {venue.relation === 'none' ? (
              <Button
                type="button"
                className={primary}
                disabled={disabled}
                aria-label={t('app.venues.sharing.askFor', { name: venue.name })}
                onClick={() => onAsk(venue)}
              >
                {t('app.venues.sharing.ask')}
              </Button>
            ) : (
              <p className="similar-venues__state">
                {t(`app.venues.sharing.already.${venue.relation}`, { name: venue.ownerName })}
              </p>
            )}
          </li>
        ))}
      </ul>
      <Button
        type="button"
        variant="outline"
        className="app-button app-button--secondary"
        disabled={disabled}
        onClick={onDiscard}
      >
        {t('app.venues.sharing.other')}
      </Button>
    </section>
  );
}
