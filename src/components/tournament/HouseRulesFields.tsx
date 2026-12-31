import { useId, useLayoutEffect, useRef } from 'react';
import { Check, CircleOff, Droplets, Swords, Trophy, X, type LucideIcon } from 'lucide-react';
import { WIN_METHODS, type WinMethod } from '@/domain/winMethods';
import { BRACKETS, RULE_TAGS, type Bracket, type RuleTag } from '@/domain/tournamentRules';
import { SegmentedChoice } from '@/components/ui/SegmentedChoice';
import { TieBreakerField } from '@/components/tournament/TieBreakerField';
import type { TieBreaker } from '@/domain/tieBreakers';
import { winMethodIcons } from '@/components/tournament/winMethodIcons';
import { ruleTagIcons } from '@/components/tournament/ruleTagIcons';
import i18n from '@/i18n';

export type HouseRules = {
  tracksKills: boolean;
  tracksFirstBlood: boolean;
  tracksWinMethod: boolean;
  winMethods: WinMethod[];
  tieBreakers: TieBreaker[];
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

/** Lo que un torneo anterior puede anotar sin desempatar por ello. */
const recordable = {
  kills: { icon: Swords, label: 'app.common.kills', rule: 'tracksKills' },
  firstBlood: { icon: Droplets, label: 'app.common.firstBlood', rule: 'tracksFirstBlood' },
} as const;
type Recordable = keyof typeof recordable;

/**
 * Reglas de la casa: con qué se desempata, qué más se anota y, debajo, las informativas de la
 * página del torneo. Kills y primera sangre se anotan al agregarlas al desempate; la forma de
 * victoria va aparte porque solo se anota. Lo usan nuevo torneo, configuración,
 * eventos y el modo prueba.
 */
export function HouseRulesFields({
  value,
  onChange,
  showTournamentRules = true,
  tieBreakersLocked,
  tieBreakersNote,
  freeTables = false,
}: {
  value: HouseRules;
  onChange: (next: HouseRules) => void;
  /** Sin página pública (modo prueba), el bracket y las etiquetas no tienen dónde verse. */
  showTournamentRules?: boolean;
  /** Por qué ya no se puede cambiar el desempate. */
  tieBreakersLocked?: string;
  tieBreakersNote?: string;
  /** Mesas libres: no se desempata, así que kills y primera sangre solo se anotan. */
  freeTables?: boolean;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const nextFocus = useRef<string>(undefined);
  const set = (patch: Partial<HouseRules>) => onChange({ ...value, ...patch });
  const recorded = (Object.keys(recordable) as Recordable[]).filter(
    (item) => value[recordable[item].rule] && !value.tieBreakers.includes(item),
  );
  const stopRecording = (item: Recordable) => {
    nextFocus.current = `add-${item}`;
    set({ [recordable[item].rule]: false });
  };
  // La fila quitada desaparece: el foco pasa al botón que la agrega al desempate.
  useLayoutEffect(() => {
    if (nextFocus.current)
      root.current?.querySelector<HTMLElement>(`[data-focus="${nextFocus.current}"]`)?.focus();
    nextFocus.current = undefined;
  });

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
    <div className="house-rules" ref={root}>
      {freeTables ? (
        <fieldset>
          <legend>{i18n.t('app.freeTables.record')}</legend>
          <div className="win-method-chips">
            {(Object.keys(recordable) as Recordable[]).map((item) => (
              <RuleChip
                key={item}
                icon={recordable[item].icon}
                label={i18n.t(recordable[item].label)}
                checked={value[recordable[item].rule]}
                onChange={(on) => set({ [recordable[item].rule]: on })}
              />
            ))}
          </div>
        </fieldset>
      ) : (
        <TieBreakerField
          value={value.tieBreakers}
          tracksKills={value.tracksKills}
          tracksFirstBlood={value.tracksFirstBlood}
          locked={tieBreakersLocked}
          note={tieBreakersNote}
          onChange={(tieBreakers, change) =>
            set({
              tieBreakers,
              ...(change?.item === 'kills' && { tracksKills: change.used }),
              ...(change?.item === 'firstBlood' && { tracksFirstBlood: change.used }),
            })
          }
        />
      )}
      {!freeTables && recorded.length > 0 && (
        <fieldset className="tie-breakers">
          <legend>{i18n.t('app.houseRules.record')}</legend>
          <ul>
            {recorded.map((item) => {
              const { icon: Icon, label } = recordable[item];
              const remove = i18n.t('app.tieBreakers.remove', {
                name: i18n.t(label).toLocaleLowerCase(i18n.language),
              });
              return (
                <li key={item}>
                  <Icon aria-hidden />
                  <span>
                    <strong>{i18n.t(label)}</strong>
                    <small>{i18n.t('app.houseRules.recordOnly')}</small>
                  </span>
                  <span className="tie-breakers__actions">
                    <button
                      type="button"
                      className="is-danger"
                      aria-label={remove}
                      title={remove}
                      onClick={() => stopRecording(item)}
                    >
                      <X aria-hidden />
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        </fieldset>
      )}
      <SegmentedChoice
        legend={i18n.t('app.winMethods.title')}
        options={[
          { value: 'off', label: i18n.t('app.houseRules.winMethodOff'), icon: CircleOff },
          { value: 'on', label: i18n.t('app.houseRules.winMethodOn'), icon: Trophy },
        ]}
        value={value.tracksWinMethod ? 'on' : 'off'}
        hint={i18n.t(
          `app.houseRules.${value.tracksWinMethod ? 'winMethodOnHint' : 'winMethodOffHint'}`,
        )}
        onChange={(next) => set({ tracksWinMethod: next === 'on' })}
      />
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
