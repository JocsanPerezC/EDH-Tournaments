import { useTranslation } from 'react-i18next';
import { SearchSelect } from '@/components/ui/SearchSelect';
import type { EventDraft } from '@/domain/events';
import type { EventFormTools } from '@/features/events/eventFormTools';

const frequencies = ['weekly', 'biweekly', 'monthly'] as const;
const zones = Intl.supportedValuesOf?.('timeZone') ?? ['America/Costa_Rica'];

/** Cada cuánto y hasta cuándo se repite el evento, y en qué zona horaria. */
export function EventRepeatFields({
  form,
  minTarget,
}: {
  form: EventFormTools;
  minTarget: number;
}) {
  const { t } = useTranslation();
  const { draft, busy, patch, input } = form;
  const duration = draft.target !== null ? 'target' : draft.endsOn !== null ? 'date' : 'forever';
  const zoneOptions = [...new Set([draft.timeZone, 'UTC', ...zones])]
    .sort()
    .map((value) => ({ value, label: value.replaceAll('_', ' ') }));

  return (
    <fieldset disabled={busy}>
      <legend>{t('app.eventFields.repeat')}</legend>
      <div className="event-form__grid">
        <label>
          {t('app.eventFields.frequency')}
          <select
            className="app-field"
            value={draft.frequency}
            onChange={(e) => patch({ frequency: e.target.value as EventDraft['frequency'] })}
          >
            {frequencies.map((v) => (
              <option value={v} key={v}>
                {t(`app.eventFields.${v}`)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('app.eventFields.duration')}
          <select
            className="app-field"
            value={duration}
            onChange={(e) =>
              patch({
                target: e.target.value === 'target' ? Math.max(8, minTarget) : null,
                endsOn: e.target.value === 'date' ? '' : null,
              })
            }
          >
            {(['forever', 'date', 'target'] as const).map((key) => (
              <option value={key} key={key}>
                {t(`app.eventFields.until.${key}`)}
              </option>
            ))}
          </select>
        </label>
        {duration === 'date' &&
          input('endsOn', t('app.eventFields.endsOn'), {
            type: 'date',
            min: draft.startsOn,
            required: true,
          })}
        {duration === 'target' &&
          input('target', t('app.eventFields.target'), {
            type: 'number',
            min: minTarget,
            max: 500,
            required: true,
          })}
        <label>
          {t('app.eventFields.timeZone')}
          <SearchSelect
            value={draft.timeZone}
            options={zoneOptions}
            onChange={(timeZone) => patch({ timeZone })}
            emptyLabel={t('app.eventFields.noTimeZone')}
          />
        </label>
      </div>
      <p>{t('app.eventFields.scheduleHint')}</p>
    </fieldset>
  );
}
