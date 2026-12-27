import { describe, expect, it } from 'vitest';
import { knownFormat } from '@/domain/formats';

describe('Formatos', () => {
  it('reconoce los de la lista aunque se hayan escrito distinto y conserva los demás', () => {
    expect(knownFormat(' cedh ')).toBe('cEDH');
    expect(knownFormat('COMMANDER')).toBe('Commander');
    expect(knownFormat('Pauper Commander')).toBe('Pauper Commander');
  });
});
