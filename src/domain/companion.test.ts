import { describe, expect, it } from 'vitest';
import { companionLink } from '@/domain/companion';

describe('companionLink', () => {
  it('acepta enlaces de Wizards y los deja con https', () => {
    const link = 'magic.wizards.com/en/products/companion-app?shortCode=ABC1234';
    expect(companionLink(link)).toBe('https://' + link);
    expect(companionLink(' http://' + link)).toBe('https://' + link);
    expect(companionLink('  ')).toBe('');
    expect(companionLink()).toBe('');
  });

  it.each([
    'https://wizards.com.ejemplo.com/',
    'https://falsowizards.com/',
    'https://ejemplo.com/?wizards.com',
    'https://magic.wizards.com:8443/',
    'javascript:alert(1)',
    'ABC1234',
  ])('rechaza %s', (link) => expect(companionLink(link)).toBeNull());
});
