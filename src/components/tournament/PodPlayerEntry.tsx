import { Circle, Crown, Droplets, Equal } from 'lucide-react';
import { OutcomeButtons } from '@/components/tournament/OutcomeButtons';
import { winnerFieldId } from '@/components/tournament/podFields';
import { field } from '@/components/ui/classes';
import type { PodEntryDraft, PodEntryErrors } from '@/domain/podEntry';
import i18n from '@/i18n';

/**
 * Un jugador al llenar la mesa, en una fila: su nombre (tocarlo lo marca como ganador), puntos,
 * kills y primera sangre. Tocar otra vez lo elegido lo quita (un radio no lo hace solo). En modo `detailed`, el nombre no se toca y cada quien elige su resultado.
 */
export function PodPlayerEntry({
  podId,
  playerId,
  name,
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
  const number = (key: 'points' | 'kills', label: string, max?: number) => (
    <input
      name={`${key}-${playerId}`}
      type="number"
      min="0"
      max={max}
      inputMode="numeric"
      value={entry[key]}
      aria-label={label}
      aria-invalid={Boolean(errors[key])}
      aria-describedby={errors[key] ? fieldId(`${key}-error`) : undefined}
      // El 0 inicial se reemplaza al escribir, sin borrarlo antes.
      onFocus={(event) => event.target.select()}
      onChange={(event) => onChange({ [key]: event.target.value })}
      className={`${field} pod-row__number`}
    />
  );
  const won = entry.outcome === 'win';
  const Mark = won ? Crown : entry.outcome === 'draw' ? Equal : Circle;
  return (
    <div className={`pod-row${entry.outcome ? ` pod-row--${entry.outcome}` : ''}`}>
      {detailed ? (
        <span className="pod-row__name">{name}</span>
      ) : (
        <label className="pod-row__name">
          <input
            id={winnerFieldId(podId, playerId)}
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
          <Mark aria-hidden size={18} />
          <span>{name}</span>
        </label>
      )}
      {number('points', i18n.t('app.tournament.pointsFor', { player: name }))}
      {tracksKills &&
        number('kills', i18n.t('app.tournament.killsFor', { player: name }), killsMax)}
      {tracksFirstBlood && (
        <span className="pod-first-blood">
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
