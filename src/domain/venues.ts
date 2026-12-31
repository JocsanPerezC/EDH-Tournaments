import { homeCountry } from '@/domain/countries';
import type { EventSeries } from '@/domain/events';
import type { Tournament } from '@/domain/types';

export type VenuePoint = { latitude: number | null; longitude: number | null };

export type VenueDraft = VenuePoint & {
  isPublic?: boolean;
  name: string;
  /** Código ISO. Falta en las sedes anteriores: léelo con `countryOf`. */
  country?: string;
  /** Provincia, estado o región; vacía donde no se usa. */
  province: string;
  /** Ciudad o cantón. */
  canton: string;
  district: string;
  address: string;
  phone: string;
  website: string;
};
export type Venue = VenueDraft & {
  id: string;
  imageUrl?: string;
  /** Quien la administra, si es de otra cuenta que dio permiso para usarla. */
  ownerName?: string;
};
/** Qué hay entre una cuenta y una sede ajena: nada, o cómo va su solicitud para usarla. */
export type VenueRelation = 'none' | 'pending' | 'accepted' | 'rejected';
/** Sede de otra cuenta que podría ser la que se está agregando. */
export type SimilarVenue = Venue & { ownerName: string; relation: VenueRelation };
/** Sede de otra cuenta que se puede usar o que se pidió. Sin permiso, llega sin dirección. */
export type SharedVenue = Venue & {
  ownerName: string;
  permissionId: string;
  status: Exclude<VenueRelation, 'none'>;
};
/** Quien pidió usar una sede propia o ya puede hacerlo. */
export type VenuePermission = {
  id: string;
  venueId: string;
  venueName: string;
  status: 'pending' | 'accepted';
  message: string;
  name: string;
  avatarUrl?: string | null;
};
export type VenueTournament = Pick<
  Tournament,
  'id' | 'name' | 'format' | 'publicSlug' | 'status' | 'createdAt'
> & { eventDate?: string | null; players: number };
export type PublicVenue = Venue & { events: EventSeries[]; tournaments: VenueTournament[] };

export function newVenueDraft(): VenueDraft {
  return {
    name: '',
    country: homeCountry(),
    province: '',
    canton: '',
    district: '',
    address: '',
    phone: '',
    website: '',
    latitude: null,
    longitude: null,
  };
}

export function validPhone(input: string) {
  const value = input.trim();
  const digits = value.replace(/\D/g, '').length;
  return !value || (/^\+?[\d ().-]+$/.test(value) && digits >= 5 && digits <= 15);
}

export function normalizedWebsite(input: string) {
  const value = input.trim();
  if (!value) return '';
  if (/[\s\\]/.test(value) || (/^[a-z][\w+.-]*:/i.test(value) && !/^https?:\/\//i.test(value)))
    return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value);
    const labels = url.hostname.split('.');
    if (
      url.username ||
      url.password ||
      labels.length < 2 ||
      labels.includes('') ||
      url.href.length > 300
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}

export function eventLocation({
  id,
  isPublic,
  name,
  country,
  province,
  canton,
  district,
  address,
  latitude,
  longitude,
  phone,
  website,
}: Venue) {
  return {
    venueId: id,
    venuePublic: isPublic,
    venue: name,
    country,
    province,
    canton,
    district,
    address,
    latitude,
    longitude,
    phone,
    website,
  };
}

type Area = { canton: string; province: string };

// «Cartago, Cartago»: el cantón central se llama igual que su provincia.
const join = (parts: (string | undefined)[]) =>
  parts
    .filter(Boolean)
    .filter((part, index, all) => part !== all[index - 1])
    .join(', ');

/** Ciudad y región. `country` es el nombre a mostrar, normalmente el de `foreignCountry`. */
export function venueArea({ canton, province }: Area, country?: string) {
  return join([canton, province, country]);
}

export function venueAddress(
  place: Area & { address: string; district?: string },
  country?: string,
) {
  return join([place.address, place.district, place.canton, place.province, country]);
}

export function directionsUrl(place: VenuePoint, description: string) {
  const point =
    place.latitude !== null && place.longitude !== null
      ? place.latitude + ',' + place.longitude
      : description;
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(point);
}
