import { useTranslation } from 'react-i18next';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { Select } from '@/components/ui/Select';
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
      <div className="event-form__grid form-pairs">
        <label>
          {t('app.eventFields.frequency')}
          <Select
            label={t('app.eventFields.frequency')}
            options={frequencies.map((value) => ({ value, label: t(`app.eventFields.${value}`) }))}
            value={draft.frequency}
            onChange={(frequency) => patch({ frequency })}
          />
        </label>
        <label>
          {t('app.eventFields.duration')}
          <Select
            label={t('app.eventFields.duration')}
            options={(['forever', 'date', 'target'] as const).map((value) => ({
              value,
              label: t(`app.eventFields.until.${value}`),
            }))}
            value={duration}
            onChange={(value) =>
              patch({
                target: value === 'target' ? Math.max(8, minTarget) : null,
                endsOn: value === 'date' ? '' : null,
              })
            }
          />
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
