import { useId } from 'react';
import { Check, Droplets, Swords, Trophy, type LucideIcon } from 'lucide-react';
import { WIN_METHODS, type WinMethod } from '@/domain/winMethods';
import { BRACKETS, RULE_TAGS, type Bracket, type RuleTag } from '@/domain/tournamentRules';
import { winMethodIcons } from '@/components/tournament/winMethodIcons';
import { ruleTagIcons } from '@/components/tournament/ruleTagIcons';
import i18n from '@/i18n';

export type HouseRules = {
  tracksKills: boolean;
  tracksFirstBlood: boolean;
  tracksWinMethod: boolean;
  winMethods: WinMethod[];
  /** Informativas: se muestran en la página del torneo. `null`: sin límite de bracket. */
  maxBracket: Bracket | null;
  ruleTags: RuleTag[];
};

/** Regla que se enciende y apaga al tocarla; encendida lleva una marca, no solo color. */
function RuleChip({
  icon: Icon,
  label,
  checked,
  onChange,
}: {
  icon: LucideIcon;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const Mark = checked ? Check : Icon;
  return (
    <label className={`win-method-chip rule-chip${checked ? ' is-selected' : ''}`}>
      <input
        className="sr-only"
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <Mark aria-hidden />
      {label}
    </label>
  );
}

/**
 * Reglas de la casa como etiquetas: lo que se anota en cada mesa además de los puntos y, debajo,
 * las informativas de la página del torneo. Lo usan nuevo torneo, configuración, eventos y el
 * modo prueba.
 */
export function HouseRulesFields({
  value,
  onChange,
  showTournamentRules = true,
}: {
  value: HouseRules;
  onChange: (next: HouseRules) => void;
  /** Sin página pública (modo prueba), el bracket y las etiquetas no tienen dónde verse. */
  showTournamentRules?: boolean;
}) {
  const id = useId();
  const set = (patch: Partial<HouseRules>) => onChange({ ...value, ...patch });

  // Siempre queda al menos una forma: sin ninguna, la regla no tendría sentido.
  const toggleMethod = (method: WinMethod, on: boolean) => {
    const winMethods = WIN_METHODS.filter((item) =>
      item === method ? on : value.winMethods.includes(item),
    );
    if (winMethods.length) set({ winMethods });
  };
  const toggleTag = (tag: RuleTag, on: boolean) =>
    set({
      ruleTags: RULE_TAGS.filter((item) => (item === tag ? on : value.ruleTags.includes(item))),
    });

  return (
    <div className="house-rules">
      <fieldset>
        <legend>{i18n.t('app.houseRules.record')}</legend>
        <div className="win-method-chips">
          <RuleChip
            icon={Swords}
            label={i18n.t('app.common.kills')}
            checked={value.tracksKills}
            onChange={(tracksKills) => set({ tracksKills })}
          />
          <RuleChip
            icon={Droplets}
            label={i18n.t('app.common.firstBlood')}
            checked={value.tracksFirstBlood}
            onChange={(tracksFirstBlood) => set({ tracksFirstBlood })}
          />
          <RuleChip
            icon={Trophy}
            label={i18n.t('app.winMethods.title')}
            checked={value.tracksWinMethod}
            onChange={(tracksWinMethod) => set({ tracksWinMethod })}
          />
        </div>
      </fieldset>
      {value.tracksWinMethod && (
        <fieldset className="house-rules__detail">
          <legend>{i18n.t('app.winMethods.options')}</legend>
          <div className="win-method-chips">
            {WIN_METHODS.map((method) => (
              <RuleChip
                key={method}
                icon={winMethodIcons[method]}
                label={i18n.t(`app.winMethods.${method}`)}
                checked={value.winMethods.includes(method)}
                onChange={(on) => toggleMethod(method, on)}
              />
            ))}
          </div>
        </fieldset>
      )}
      {showTournamentRules && (
        <>
          <fieldset>
            <legend>{i18n.t('app.tournamentRules.group')}</legend>
            <div className="win-method-chips">
              {RULE_TAGS.map((tag) => (
                <RuleChip
                  key={tag}
                  icon={ruleTagIcons[tag]}
                  label={i18n.t(`app.tournamentRules.${tag}`)}
                  checked={value.ruleTags.includes(tag)}
                  onChange={(on) => toggleTag(tag, on)}
                />
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>{i18n.t('app.tournamentRules.bracket')}</legend>
            <div className="bracket-picker__options">
              {[null, ...BRACKETS].map((bracket) => (
                <label
                  key={bracket ?? 'none'}
                  className={`bracket-picker__option${
                    value.maxBracket === bracket ? ' is-selected' : ''
                  }`}
                  title={bracket ? i18n.t(`app.tournamentRules.names.${bracket}`) : undefined}
                >
                  <input
                    className="sr-only"
                    type="radio"
                    name={`${id}-bracket`}
                    checked={value.maxBracket === bracket}
                    onChange={() => set({ maxBracket: bracket })}
                  />
                  {bracket ?? i18n.t('app.tournamentRules.noBracket')}
                </label>
              ))}
            </div>
            {value.maxBracket && (
              <p>
                <strong>{i18n.t(`app.tournamentRules.names.${value.maxBracket}`)}.</strong>{' '}
                {i18n.t(`app.tournamentRules.descriptions.${value.maxBracket}`)}
              </p>
            )}
          </fieldset>
        </>
      )}
    </div>
  );
}
