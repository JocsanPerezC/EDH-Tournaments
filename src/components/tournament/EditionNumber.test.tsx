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
  it('no repite la fecha si el nombre ya termina con ella', () => {
    const label = i18n.t('app.events.edition', { number: 1 });
    const text = (name: string, total?: number) =>
      render(<EditionNumber number={1} total={total} name={name} />).container.textContent;
    expect(text('Liga · ' + label)).toBe('');
    expect(text('Liga · ' + label + '0')).toBe(label);
    expect(text('Liga · ' + label, 8)).toBe(
      i18n.t('app.events.editionOf', { number: 1, total: 8 }),
    );
  });
});
