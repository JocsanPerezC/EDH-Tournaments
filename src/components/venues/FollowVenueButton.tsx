import { useTranslation } from 'react-i18next';
import { Check, Plus } from 'lucide-react';
import type { VenueFollows } from '@/components/venues/useVenueFollows';
import type { Venue } from '@/domain/venues';

/** Seguir o dejar de seguir una sede. `primary` cuando es la acción principal de la página. */
export function FollowVenueButton({
  venue,
  follows: { venues, toggle },
  primary = false,
}: {
  venue: Venue;
  follows: VenueFollows;
  primary?: boolean;
}) {
  const { t } = useTranslation();
  const following = venues.some((item) => item.id === venue.id);
  const Icon = following ? Check : Plus;
  const label = t(following ? 'app.venues.follow.on' : 'app.venues.follow.start');
  return (
    <button
      type="button"
      className={
        'app-button follow-button app-button--' + (primary && !following ? 'primary' : 'secondary')
      }
      aria-label={label + ' ' + venue.name}
      aria-pressed={following}
      title={following ? t('app.venues.follow.stop') : undefined}
      onClick={() => toggle(venue)}
    >
      <Icon size={17} aria-hidden="true" />
      {label}
    </button>
  );
}
