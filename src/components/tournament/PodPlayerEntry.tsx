import { Droplets } from 'lucide-react';
import { OutcomeButtons } from '@/components/tournament/OutcomeButtons';
import { field } from '@/components/ui/classes';
import type { PodEntryDraft, PodEntryErrors } from '@/domain/podEntry';
import i18n from '@/i18n';

/** Resultado, puntos, bajas y primera sangre de un jugador al llenar la mesa. */
export function PodPlayerEntry({
  podId,
  playerId,
  name,
  entry,
  errors: playerErrors,
  killsMax,
  tracksKills,
  tracksFirstBlood,
  hadFirstBlood,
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
  /** Primera sangre ya guardada: la elección inicial. */
  hadFirstBlood: boolean;
  onChange: (patch: Partial<PodEntryDraft>) => void;
}) {
  const fieldId = (part: string) => `pod-${podId}-${playerId}-${part}`;
  return (
    <section className="pod-entry pod-entry--editable" aria-labelledby={fieldId('name')}>
      <div className="pod-entry__header">
        <h5 id={fieldId('name')}>{name}</h5>
        <OutcomeButtons
          playerId={`${podId}-${playerId}`}
          playerName={name}
          value={entry.outcome ?? null}
          invalid={Boolean(playerErrors.outcome)}
          describedBy={playerErrors.outcome ? fieldId('outcome-error') : undefined}
          onChange={(next) => onChange({ outcome: next })}
        />
      </div>
      {playerErrors.outcome && (
        <p id={fieldId('outcome-error')} className="app-field-error pod-entry__error">
          {i18n.t('app.tournament.entryErrors.outcomeRequired')}
        </p>
      )}
      <div
        className={`pod-entry__fields ${
          tracksFirstBlood ? 'pod-entry__fields--with-first-blood' : ''
        }`}
      >
        <label>
          {i18n.t('app.common.points')}
          <input
            name={`points-${playerId}`}
            type="number"
            min="0"
            inputMode="numeric"
            value={entry.points}
            aria-label={i18n.t('app.tournament.pointsFor', { player: name })}
            aria-invalid={Boolean(playerErrors.points)}
            aria-describedby={playerErrors.points ? fieldId('points-error') : undefined}
            onChange={(event) => onChange({ points: event.target.value })}
            className={`${field} mt-2 py-2`}
          />
          {playerErrors.points && (
            <span id={fieldId('points-error')} className="app-field-error">
              {i18n.t('app.tournament.entryErrors.pointsInvalid')}
            </span>
          )}
        </label>
        {tracksKills && (
          <label>
            {i18n.t('app.common.kills')}
            <input
              name={`kills-${playerId}`}
              type="number"
              min="0"
              max={killsMax}
              inputMode="numeric"
              value={entry.kills}
              aria-label={i18n.t('app.tournament.killsFor', { player: name })}
              aria-invalid={Boolean(playerErrors.kills)}
              aria-describedby={playerErrors.kills ? fieldId('kills-error') : undefined}
              onChange={(event) => onChange({ kills: event.target.value })}
              className={`${field} mt-2 py-2`}
            />
            {playerErrors.kills && (
              <span id={fieldId('kills-error')} className="app-field-error">
                {i18n.t('app.tournament.entryErrors.killsInvalid', { max: killsMax })}
              </span>
            )}
          </label>
        )}
        {tracksFirstBlood && (
          <label className="pod-first-blood">
            {i18n.t('app.common.firstBlood')}
            <span className="pod-first-blood__control">
              <input
                type="radio"
                name="firstBlood"
                value={playerId}
                defaultChecked={hadFirstBlood}
                aria-label={i18n.t('app.tournament.firstBloodFor', { player: name })}
                className="pod-first-blood__input"
              />
              <Droplets aria-hidden />
              {/* El texto sigue al radio por CSS: solo una persona por mesa dice "Sí". */}
              <span className="pod-first-blood__no">{i18n.t('app.common.no')}</span>
              <span className="pod-first-blood__yes">{i18n.t('app.common.yes')}</span>
            </span>
          </label>
        )}
      </div>
    </section>
  );
}
