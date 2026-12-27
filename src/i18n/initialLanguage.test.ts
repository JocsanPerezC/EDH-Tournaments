import { describe, expect, it } from 'vitest';
import { initialLanguage } from '@/i18n/initialLanguage';

const visit = { stored: null, pathname: '/', browser: 'es-CR', userAgent: 'Mozilla/5.0 Chrome' };

describe('initialLanguage', () => {
  it('respeta el idioma que la persona ya usó, también en /en', () => {
    expect(initialLanguage({ ...visit, stored: 'es', pathname: '/en', browser: 'en-US' })).toBe(
      'es',
    );
  });

  it('usa inglés en /en y, en lo demás, el idioma del navegador', () => {
    expect(initialLanguage({ ...visit, pathname: '/en' })).toBe('en');
    expect(initialLanguage(visit)).toBe('es');
    expect(initialLanguage({ ...visit, browser: 'en-US' })).toBe('en');
  });

  it('a los buscadores les muestra el idioma de la dirección', () => {
    const google = {
      ...visit,
      browser: 'en-US',
      userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    };
    expect(initialLanguage(google)).toBe('es');
    expect(initialLanguage({ ...google, pathname: '/en' })).toBe('en');
  });
});
