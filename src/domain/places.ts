import { countryOf } from '@/domain/countries';
import type { VenuePoint } from '@/domain/venues';

export type Point = { latitude: number; longitude: number };
type Place = VenuePoint & { country?: string; province: string; canton: string };
export type City = Point & { key: string; country?: string; province: string; canton: string };

export const plainText = (value: string) =>
  value.trim().toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

/** Distancia en línea recta. Infinity si falta alguno de los dos puntos. */
export function distanceKm(from: Point | null | undefined, to: VenuePoint | undefined) {
  if (!from || !to || to.latitude === null || to.longitude === null) return Infinity;
  const radians = Math.PI / 180;
  const a =
    Math.sin(((to.latitude - from.latitude) * radians) / 2) ** 2 +
    Math.cos(to.latitude * radians) *
      Math.cos(from.latitude * radians) *
      Math.sin(((to.longitude - from.longitude) * radians) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Misma ciudad aunque cambien los acentos o las mayúsculas. */
export const cityKey = (place: Omit<Place, keyof VenuePoint>) =>
  [countryOf(place), plainText(place.province), plainText(place.canton)].join('|');

/**
 * Ciudades donde ya hay lugares marcados en el mapa, con su punto medio. Permiten buscar por
 * cercanía sin consultar un servicio de mapas externo.
 */
export function knownCities(places: Place[]): Map<string, City> {
  const groups = new Map<string, (Place & Point)[]>();
  for (const place of places) {
    if (place.latitude === null || place.longitude === null) continue;
    const key = cityKey(place);
    groups.set(key, [...(groups.get(key) ?? []), place as Place & Point]);
  }
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  return new Map(
    [...groups].map(([key, [first, ...rest]]) => {
      const all = [first, ...rest];
      const { country, province, canton } = first;
      return [
        key,
        {
          key,
          country,
          province,
          canton,
          latitude: mean(all.map((place) => place.latitude)),
          longitude: mean(all.map((place) => place.longitude)),
        },
      ];
    }),
  );
}
