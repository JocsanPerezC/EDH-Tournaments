import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HouseRulesFields, type HouseRules } from '@/components/tournament/HouseRulesFields';
import { TournamentRuleTags } from '@/components/tournament/TournamentRuleTags';
import { cleanRuleTags, isBracket } from '@/domain/tournamentRules';
import { WIN_METHODS } from '@/domain/winMethods';
import i18n from '@/i18n';

const initial: HouseRules = {
  tracksKills: true,
  tracksFirstBlood: false,
  tracksWinMethod: false,
  winMethods: [...WIN_METHODS],
  maxBracket: 2,
  ruleTags: ['proxies'],
};

function Harness({ onRules }: { onRules: (rules: HouseRules) => void }) {
  const [rules, setRules] = useState(initial);
  return (
    <HouseRulesFields
      value={rules}
      onChange={(next) => {
        setRules(next);
        onRules(next);
      }}
    />
  );
}

describe('reglas del torneo', () => {
  it('valida brackets y limpia etiquetas', () => {
    expect(isBracket(5)).toBe(true);
    expect(isBracket(6)).toBe(false);
    expect(isBracket(null)).toBe(false);
    expect(cleanRuleTags(['mulligan', 'otra', 'proxies', 'proxies'])).toEqual([
      'proxies',
      'mulligan',
    ]);
  });

  it('enciende y apaga cada regla al tocarla', () => {
    let latest = initial;
    render(<Harness onRules={(rules) => (latest = rules)} />);
    const chip = (key: string) => screen.getByRole('checkbox', { name: i18n.t(key) });

    fireEvent.click(chip('app.common.kills'));
    fireEvent.click(chip('app.tournamentRules.mulligan'));
    fireEvent.click(screen.getByRole('radio', { name: i18n.t('app.tournamentRules.noBracket') }));
    expect(latest).toMatchObject({
      tracksKills: false,
      maxBracket: null,
      ruleTags: ['proxies', 'mulligan'],
    });
  });

  it('deja siempre al menos una forma de victoria', () => {
    let latest = initial;
    render(<Harness onRules={(rules) => (latest = rules)} />);
    fireEvent.click(screen.getByRole('checkbox', { name: i18n.t('app.winMethods.title') }));
    for (const method of WIN_METHODS)
      fireEvent.click(screen.getByRole('checkbox', { name: i18n.t(`app.winMethods.${method}`) }));
    expect(latest.winMethods).toEqual([WIN_METHODS.at(-1)]);
  });

  it('muestra las etiquetas solo si el torneo tiene alguna', () => {
    const { container, rerender } = render(
      <TournamentRuleTags tournament={{ maxBracket: null, ruleTags: [] }} />,
    );
    expect(container).toBeEmptyDOMElement();

    rerender(<TournamentRuleTags tournament={{ maxBracket: 4, ruleTags: ['banlist'] }} />);
    expect(
      screen.getByText(
        i18n.t('app.tournamentRules.upTo', {
          bracket: 4,
          name: i18n.t('app.tournamentRules.names.4'),
        }),
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(i18n.t('app.tournamentRules.banlist'))).toBeInTheDocument();
  });
});
