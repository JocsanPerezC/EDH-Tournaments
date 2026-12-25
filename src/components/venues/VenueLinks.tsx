import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Globe, MapPin, Phone, Store } from 'lucide-react';
import { directionsUrl, normalizedWebsite, validPhone, type VenuePoint } from '@/domain/venues';

type Props = {
  place: VenuePoint & { phone?: string; website?: string };
  description: string;
  /** Ruta de la página pública de la sede, si tiene. */
  profile?: string;
};

export function VenueLinks({ place, description, profile }: Props) {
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
      {profile && (
        <Link className="events-link" to={profile}>
          <Store aria-hidden size={16} />
          {t('app.venues.profile')}
        </Link>
      )}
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
