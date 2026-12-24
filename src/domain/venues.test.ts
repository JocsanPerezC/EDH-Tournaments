import { describe, expect, it } from 'vitest';
import { directionsUrl, normalizedWebsite, validPhone } from '@/domain/venues';

describe('Datos públicos de una sede', () => {
  it('admite enlaces web y descarta otros protocolos y credenciales', () => {
    expect(normalizedWebsite('tienda.cr/torneos')).toBe('https://tienda.cr/torneos');
    expect(normalizedWebsite('http://tienda.cr')).toBe('http://tienda.cr/');
    for (const value of [
      'mailto:tienda@example.org',
      'javascript:alert(1)',
      'https://user:pw@example.org',
      'una tienda.cr',
      'https://',
      '.com',
      'tienda.',
      'tienda..cr',
    ]) {
      expect(normalizedWebsite(value)).toBeNull();
    }
  });
  it('acepta teléfonos opcionales con prefijo internacional y limita los dígitos', () => {
    expect(validPhone('')).toBe(true);
    expect(validPhone('+506 2000-0000')).toBe(true);
    expect(validPhone('123')).toBe(false);
    expect(validPhone('1234567890123456')).toBe(false);
    expect(validPhone('55555;123')).toBe(false);
  });
  it('usa el punto incluso en el ecuador y recurre a la dirección si falta', () => {
    expect(
      new URL(directionsUrl({ latitude: 0, longitude: -84 }, 'Otra zona')).searchParams.get(
        'query',
      ),
    ).toBe('0,-84');
    const text = 'Mesa & dados, San José';
    expect(
      new URL(directionsUrl({ latitude: null, longitude: null }, text)).searchParams.get('query'),
    ).toBe(text);
  });
});
