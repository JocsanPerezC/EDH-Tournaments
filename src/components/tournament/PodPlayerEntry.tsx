import type { ReactNode } from 'react';
import { Circle, Crown, Droplets, Equal } from 'lucide-react';
import { OutcomeButtons } from '@/components/tournament/OutcomeButtons';
import { PodStepper } from '@/components/tournament/PodStepper';
import type { PodEntryDraft, PodEntryErrors } from '@/domain/podEntry';
import i18n from '@/i18n';

/**
 * Un jugador al llenar la mesa: su nombre (tocarlo, o tocar su carta, lo marca como ganador),
 * puntos, kills y primera sangre. Con `card` es su puesto en la mesa; sin ella, una fila de la
 * lista. Tocar otra vez lo elegido lo quita (un radio no lo hace solo). En modo `detailed`, el
 * nombre no se toca y cada quien elige su resultado.
 */
export function PodPlayerEntry({
  podId,
  playerId,
  name,
  card,
  entry,
  errors,
  killsMax,
  tracksKills,
  tracksFirstBlood,
  firstBlood,
  onFirstBlood,
  detailed,
  severalWinners,
  missingWinner,
  onWin,
  onChange,
}: {
  podId: string;
  playerId: string;
  name: string;
  /** Su carta, con «Mesas con cartas» encendido. */
  card?: ReactNode;
  entry: PodEntryDraft;
  errors: PodEntryErrors;
  killsMax: number;
  tracksKills: boolean;
  tracksFirstBlood: boolean;
  firstBlood: boolean;
  onFirstBlood: (on: boolean) => void;
  detailed: boolean;
  /** Puede ganar más de una persona: los nombres son casillas, no una sola opción. */
  severalWinners: boolean;
  /** Se intentó guardar sin decir quién ganó. */
  missingWinner: boolean;
  /** Marca o quita al jugador como ganador. */
  onWin: () => void;
  onChange: (patch: Partial<PodEntryDraft>) => void;
}) {
  const fieldId = (part: string) => `pod-${podId}-${playerId}-${part}`;
  const won = entry.outcome === 'win';
  const Mark = won ? Crown : entry.outcome === 'draw' ? Equal : Circle;
  const stepper = (kind: 'points' | 'kills', max?: number) => (
    <PodStepper
      kind={kind}
      playerId={playerId}
      player={name}
      value={entry[kind]}
      max={max}
      errorId={errors[kind] ? fieldId(`${kind}-error`) : undefined}
      onChange={(value) => onChange({ [kind]: value })}
    />
  );
  return (
    <div
      className={`pod-row${card ? ' pod-row--seat' : ''}${
        entry.outcome ? ` pod-row--${entry.outcome}` : ''
      }`}
    >
      {detailed ? (
        <div className="pod-row__name">
          {card}
          <span>{name}</span>
        </div>
      ) : (
        <label className="pod-row__name">
          <input
            className="sr-only"
            aria-label={name}
            type={severalWinners ? 'checkbox' : 'radio'}
            name={`quick-${podId}`}
            checked={won}
            aria-invalid={missingWinner || undefined}
            aria-describedby={missingWinner ? `pod-${podId}-winner-error` : undefined}
            onChange={onWin}
            onClick={() => won && !severalWinners && onWin()}
          />
          {card || <Mark aria-hidden size={18} />}
          <span>{name}</span>
        </label>
      )}
      {tracksFirstBlood && (
        <span className="pod-first-blood" title={i18n.t('app.common.firstBlood')}>
          <input
            type="radio"
            name="firstBlood"
            value={playerId}
            checked={firstBlood}
            onChange={() => onFirstBlood(true)}
            onClick={() => firstBlood && onFirstBlood(false)}
            aria-label={i18n.t('app.tournament.firstBloodFor', { player: name })}
          />
          <Droplets aria-hidden />
        </span>
      )}
      {detailed && (
        <OutcomeButtons
          playerId={`${podId}-${playerId}`}
          playerName={name}
          value={entry.outcome ?? null}
          invalid={Boolean(errors.outcome)}
          describedBy={errors.outcome ? fieldId('outcome-error') : undefined}
          onChange={(outcome) => onChange({ outcome })}
        />
      )}
      {detailed && errors.outcome && (
        <p id={fieldId('outcome-error')} className="app-field-error">
          {i18n.t('app.tournament.entryErrors.outcomeRequired')}
        </p>
      )}
      <div className="pod-row__numbers">
        {stepper('points')}
        {tracksKills && stepper('kills', killsMax)}
      </div>
      {errors.points && (
        <p id={fieldId('points-error')} className="app-field-error">
          {i18n.t('app.common.points')}: {i18n.t('app.tournament.entryErrors.pointsInvalid')}
        </p>
      )}
      {errors.kills && (
        <p id={fieldId('kills-error')} className="app-field-error">
          {i18n.t('app.common.kills')}:{' '}
          {i18n.t('app.tournament.entryErrors.killsInvalid', { max: killsMax })}
        </p>
      )}
    </div>
  );
}
