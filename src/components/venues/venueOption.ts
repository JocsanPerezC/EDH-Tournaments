import i18n from '@/i18n';
import type { Venue } from '@/domain/venues';

/** Una sede en una lista: nombre, barrio o ciudad, dirección y, si es de otra cuenta, de quién. */
export const venueOption = (venue: Venue) => ({
  value: venue.id,
  label: [
    venue.name,
    venue.district || venue.canton,
    venue.address,
    venue.ownerName && i18n.t('app.venues.sharing.by', { name: venue.ownerName }),
  ]
    .filter(Boolean)
    .join(' · '),
});
