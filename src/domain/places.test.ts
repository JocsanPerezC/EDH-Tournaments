import { describe, expect, it } from 'vitest';
import { cityKey, distanceKm, knownCities } from '@/domain/places';

const place = (canton: string, latitude: number | null, longitude: number | null, extra = {}) => ({
  country: 'CR',
  province: 'San José',
  canton,
  latitude,
  longitude,
  ...extra,
});

describe('Lugares cercanos', () => {
  it('une una ciudad escrita con y sin acentos y separa las de otro país', () => {
    const cities = knownCities([
      place('San José', 9.9, -84),
      place('san jose', 9.94, -84.1, { province: 'San Jose' }),
      place('San José', 37.3, -121.9, { country: 'US' }),
      place('Escazú', null, null),
    ]);
    expect(cities.size).toBe(2);
    const city = cities.get(cityKey(place('San José', null, null)));
    expect(city?.canton).toBe('San José');
    expect(city?.latitude).toBeCloseTo(9.92);
    expect(city?.longitude).toBeCloseTo(-84.05);
  });
  it('mide en kilómetros y no inventa distancias sin un punto', () => {
    const sanJose = { latitude: 9.93, longitude: -84.08 };
    expect(distanceKm(sanJose, { latitude: 9.86, longitude: -83.92 })).toBeCloseTo(19.2, 0);
    expect(distanceKm(sanJose, { latitude: null, longitude: null })).toBe(Infinity);
    expect(distanceKm(null, sanJose)).toBe(Infinity);
  });
});
