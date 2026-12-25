import { describe, expect, it } from 'vitest';
import { COUNTRIES, countryName, countryOf, countryOfZone, otherZones } from '@/domain/countries';

describe('Países', () => {
  it('nombra todos los países en los dos idiomas, sin códigos repetidos', () => {
    expect(new Set(COUNTRIES).size).toBe(COUNTRIES.length);
    for (const code of COUNTRIES)
      for (const language of ['es', 'en']) expect(countryName(code, language)).not.toBe(code);
    expect(countryName('US', 'es')).toBe('Estados Unidos');
    expect(countryName('US', 'en')).toBe('United States');
    expect(countryName('no válido', 'es')).toBe('no válido');
  });
  it('deduce el país de la zona horaria y, si no se puede, del idioma', () => {
    expect(countryOfZone('America/Costa_Rica', 'en-US')).toBe('CR');
    expect(countryOfZone('America/Mexico_City')).toBe('MX');
    expect(countryOfZone('Europe/Madrid', 'es')).toBe('ES');
    expect(countryOfZone('UTC', 'es-AR')).toBe('AR');
    expect(countryOfZone('UTC', 'es-419')).toBe('');
  });
  it('avisa si la zona horaria no es del país de la sede', () => {
    expect(otherZones('ES', 'America/Costa_Rica')).toContain('Europe/Madrid');
    expect(otherZones('ES', 'Europe/Madrid')).toEqual([]);
    expect(otherZones('ES', 'Atlantic/Canary')).toEqual([]);
    expect(otherZones('IN', 'Asia/Kolkata')).toEqual([]);
  });
  it('considera de Costa Rica las sedes anteriores', () => {
    expect(countryOf({})).toBe('CR');
    expect(countryOf({ country: 'MX' })).toBe('MX');
  });
});
