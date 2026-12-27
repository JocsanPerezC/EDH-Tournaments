import type { Venue } from '@/domain/venues';

/** Una sede en una lista: nombre, barrio o ciudad y dirección. */
export const venueOption = (venue: Venue) => ({
  value: venue.id,
  label: [venue.name, venue.district || venue.canton, venue.address].filter(Boolean).join(' · '),
});
