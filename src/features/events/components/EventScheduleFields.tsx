import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarDays } from 'lucide-react';
import { SearchSelect } from '@/components/ui/SearchSelect';
import type { EventDraft } from '@/domain/events';
import type { EventFormTools } from '@/features/events/eventFormTools';

const weekdays = [1, 2, 3, 4, 5, 6, 0];
const frequencies = ['weekly', 'biweekly', 'monthly'] as const;
const zones = Intl.supportedValuesOf?.('timeZone') ?? ['America/Costa_Rica'];

/** Calendario del evento: inicio, frecuencia, días y hasta cuándo se repite. */
export function EventScheduleFields({
  form,
  today,
  minTarget,
  isNew,
  onDaysEdited,
}: {
  form: EventFormTools;
  today: string;
  minTarget: number;
  isNew: boolean;
  onDaysEdited: () => void;
}) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const { draft, busy, patch, input, error, described } = form;
  const duration = draft.target !== null ? 'target' : draft.endsOn !== null ? 'date' : 'forever';
  const zoneOptions = [...new Set([draft.timeZone, 'UTC', ...zones])]
    .sort()
    .map((value) => ({ value, label: value.replaceAll('_', ' ') }));
  const weekday = (day: number, style: 'short' | 'long') =>
    new Date(Date.UTC(2023, 0, day + 1)).toLocaleDateString(i18n.language, {
      weekday: style,
      timeZone: 'UTC',
    });

  return (
    <fieldset disabled={busy}>
      <legend>
        <CalendarDays aria-hidden size={20} />
        {t('app.eventFields.schedule')}
      </legend>
      <div className="event-form__grid">
        {input('startsOn', t('app.eventFields.startsOn'), {
          required: true,
          type: 'date',
          min: isNew ? today : undefined,
        })}
        {input('startTime', t('app.eventFields.startTime'), { required: true, type: 'time' })}
        <label>
          {t('app.eventFields.timeZone')}
          <SearchSelect
            value={draft.timeZone}
            options={zoneOptions}
            onChange={(timeZone) => patch({ timeZone })}
            emptyLabel={t('app.eventFields.noTimeZone')}
          />
        </label>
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
      </div>
      {draft.frequency === 'monthly' ? (
        <p>{t('app.eventFields.monthlyHint')}</p>
      ) : (
        <div>
          <span className="event-form__label" id={id + '-weekdays'}>
            {t('app.eventFields.weekdays')}
          </span>
          <div className="event-form__days" role="group" aria-labelledby={id + '-weekdays'}>
            {weekdays.map((day) => {
              const selected = draft.weekdays.includes(day);
              return (
                <button
                  type="button"
                  key={day}
                  aria-pressed={selected}
                  aria-label={weekday(day, 'long')}
                  {...described('weekdays')}
                  onClick={() => {
                    onDaysEdited();
                    patch({
                      weekdays: selected
                        ? draft.weekdays.filter((d) => d !== day)
                        : [...draft.weekdays, day],
                    });
                  }}
                >
                  {weekday(day, 'short')}
                </button>
              );
            })}
          </div>
          {error('weekdays')}
        </div>
      )}
      <div className="event-form__grid">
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
      </div>
      <p>{t('app.eventFields.scheduleHint')}</p>
    </fieldset>
  );
}
