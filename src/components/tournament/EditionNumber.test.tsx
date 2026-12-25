import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EditionNumber } from '@/components/tournament/EditionNumber';
import i18n from '@/i18n';

describe('EditionNumber', () => {
  it('muestra el total solo si el evento lo tiene y nada en un torneo independiente', () => {
    const text = (number?: number, total?: number | null) =>
      render(<EditionNumber number={number} total={total} />).container.textContent;
    expect(text(6, 8)).toBe(i18n.t('app.events.editionOf', { number: 6, total: 8 }));
    expect(text(6, null)).toBe(i18n.t('app.events.edition', { number: 6 }));
    expect(text(9, 8)).toBe(i18n.t('app.events.edition', { number: 9 }));
    expect(text()).toBe('');
  });
});
