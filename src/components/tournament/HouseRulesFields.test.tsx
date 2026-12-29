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
  tieBreakers: ['kills', 'opponents'],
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

/** Botón de un criterio: agregar, quitar, subir o bajar. */
const button = (action: string, key: string) =>
  screen.getByRole('button', {
    name: i18n.t(`app.tieBreakers.${action}`, { name: i18n.t(key).toLowerCase() }),
  });
const name = (item: string) => `app.tieBreakers.names.${item}`;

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

    fireEvent.click(chip('app.tournamentRules.mulligan'));
    fireEvent.click(screen.getByRole('radio', { name: i18n.t('app.tournamentRules.noBracket') }));
    expect(latest).toMatchObject({
      maxBracket: null,
      ruleTags: ['proxies', 'mulligan'],
    });
  });

  it('deja siempre al menos una forma de victoria', () => {
    let latest = initial;
    render(<Harness onRules={(rules) => (latest = rules)} />);
    const choice = (key: string) => screen.getByRole('radio', { name: i18n.t(key) });
    fireEvent.click(choice('app.houseRules.winMethodOn'));
    expect(latest.tracksWinMethod).toBe(true);
    for (const method of WIN_METHODS)
      fireEvent.click(screen.getByRole('checkbox', { name: i18n.t(`app.winMethods.${method}`) }));
    expect(latest.winMethods).toEqual([WIN_METHODS.at(-1)]);
    fireEvent.click(choice('app.houseRules.winMethodOff'));
    expect(latest.tracksWinMethod).toBe(false);
  });

  it('ordena, quita y agrega los desempates', () => {
    let latest = initial;
    render(<Harness onRules={(rules) => (latest = rules)} />);

    fireEvent.click(button('add', name('time')));
    expect(button('remove', name('time'))).toHaveFocus();
    fireEvent.click(button('up', name('time')));
    expect(latest.tieBreakers).toEqual(['kills', 'time', 'opponents']);
    fireEvent.click(button('up', name('kills')));
    expect(latest.tieBreakers).toEqual(['kills', 'time', 'opponents']);
    fireEvent.click(button('remove', name('opponents')));
    expect(latest.tieBreakers).toEqual(['kills', 'time']);
  });

  it('anota kills y primera sangre mientras desempatan', () => {
    let latest = initial;
    render(<Harness onRules={(rules) => (latest = rules)} />);

    fireEvent.click(button('add', name('firstBlood')));
    expect(latest).toMatchObject({
      tracksFirstBlood: true,
      tieBreakers: ['kills', 'opponents', 'firstBlood'],
    });
    fireEvent.click(button('remove', name('kills')));
    expect(latest).toMatchObject({
      tracksKills: false,
      tieBreakers: ['opponents', 'firstBlood'],
    });
  });

  it('muestra lo que un torneo anterior anota sin desempatar, y deja quitarlo', () => {
    let latest = initial;
    render(
      <HouseRulesFields
        value={{ ...initial, tracksFirstBlood: true }}
        onChange={(rules) => (latest = rules)}
      />,
    );
    expect(screen.getByText(i18n.t('app.houseRules.recordOnly'))).toBeInTheDocument();
    fireEvent.click(button('remove', 'app.common.firstBlood'));
    expect(latest).toMatchObject({ tracksFirstBlood: false, tieBreakers: ['kills', 'opponents'] });
  });

  it('con la primera ronda empezada, el desempate solo se lee', () => {
    render(
      <HouseRulesFields value={initial} onChange={() => undefined} tieBreakersLocked="Fijo" />,
    );
    expect(screen.getByText('Fijo')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByRole('button')).toBeNull();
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
