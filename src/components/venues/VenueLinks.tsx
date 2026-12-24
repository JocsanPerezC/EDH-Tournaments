import { useTranslation } from 'react-i18next';
import { Globe, MapPin, Phone } from 'lucide-react';
import { directionsUrl, normalizedWebsite, validPhone, type VenuePoint } from '@/domain/venues';

type Props = {
  place: VenuePoint & { phone?: string; website?: string };
  description: string;
};

export function VenueLinks({ place, description }: Props) {
  const { t } = useTranslation();
  const website = normalizedWebsite(place.website ?? '');
  return (
    <div className="venue-links">
      <a
        className="events-link"
        href={directionsUrl(place, description)}
        target="_blank"
        rel="noreferrer"
      >
        <MapPin aria-hidden size={16} />
        {t('app.events.directions')}
        <span className="sr-only"> · {description}</span>
      </a>
      {website && (
        <a className="events-link" href={website} target="_blank" rel="noreferrer">
          <Globe aria-hidden size={16} />
          {t('app.venues.website')}
          <span className="sr-only"> · {description}</span>
        </a>
      )}
      {place.phone && validPhone(place.phone) && (
        <a className="events-link" href={'tel:' + place.phone.replace(/[^+0-9]/g, '')}>
          <Phone aria-hidden size={16} />
          {place.phone}
        </a>
      )}
    </div>
  );
}
