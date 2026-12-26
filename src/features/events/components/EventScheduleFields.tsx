import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarDays } from 'lucide-react';
import type { EventFormTools } from '@/features/events/eventFormTools';

const weekdays = [1, 2, 3, 4, 5, 6, 0];

/** Calendario del evento: primera fecha, hora y días de juego. */
export function EventScheduleFields({
  form,
  today,
  isNew,
  onDaysEdited,
}: {
  form: EventFormTools;
  today: string;
  isNew: boolean;
  onDaysEdited: () => void;
}) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const { draft, busy, patch, input, error, described } = form;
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
      <div className="event-form__grid event-form__grid--when">
        {input('startsOn', t('app.eventFields.startsOn'), {
          required: true,
          type: 'date',
          min: isNew ? today : undefined,
        })}
        {input('startTime', t('app.eventFields.startTime'), { required: true, type: 'time' })}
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
    </fieldset>
  );
}
