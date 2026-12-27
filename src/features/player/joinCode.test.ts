import { describe, expect, it } from 'vitest';
import { cleanCode, invitationFrom, invitationFromLink } from '@/features/player/joinCode';

describe('Código de invitación', () => {
  it('limpia lo escrito a mano', () => {
    expect(cleanCode(' k7q-2m9 ')).toBe('K7Q2M9');
    expect(cleanCode('k7q2m9xyz')).toBe('K7Q2M9');
  });

  it('saca la invitación de un enlace, sea código o token', () => {
    expect(invitationFrom('https://x.app/unirse/k7q2m9')).toBe('K7Q2M9');
    expect(invitationFrom('https://x.app/unirse/K7Q2M9XA4P?a=1')).toBe('k7q2m9xa4p');
    expect(invitationFrom(' k7q2m9 ')).toBe('K7Q2M9');
    expect(invitationFromLink('K7Q2M9')).toBeUndefined();
  });
});
