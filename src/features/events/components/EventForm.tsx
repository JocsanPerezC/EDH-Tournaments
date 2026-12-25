import { useId, useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollText, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { HouseRulesFields } from '@/components/tournament/HouseRulesFields';
import {
  editionName,
  eventDraftFields,
  localDate,
  newEventDraft,
  type EventDraft,
  type EventSeries,
} from '@/domain/events';
import { automaticTableCount } from '@/domain/tournamentSetup';
import {
  eventDraftErrors,
  type EventDraftErrors,
  type EventInputName,
} from '@/features/events/eventDraftErrors';
import { EventScheduleFields } from '@/features/events/components/EventScheduleFields';
import { EventVenueFields } from '@/features/events/components/EventVenueFields';
import { VenueDialog } from '@/components/venues/VenueDialog';
import { EventImageField, type EventImage } from '@/features/events/components/EventImageField';
import { useEventLocation } from '@/components/venues/useEventLocation';
import { eventLocation, type Venue } from '@/domain/venues';

type Props = {
  initial?: EventSeries;
  venues: Venue[] | null;
  canPublish?: boolean;
  onVenueAdded?: (venue: Venue) => void;
  busy: boolean;
  onSave: (draft: EventDraft, image?: EventImage) => Promise<void>;
  onCancel: () => void;
};

const visibility = ['public', 'unlisted', 'private'] as const;

export function EventForm({
  initial,
  venues,
  canPublish = false,
  onVenueAdded,
  busy,
  onSave,
  onCancel,
}: Props) {
  const { t, i18n } = useTranslation();
  const language = i18n.language.startsWith('en') ? 'en' : 'es';
  const id = useId();
  const [addingVenue, setAddingVenue] = useState(false);
  const gps = useEventLocation();
  const savingDisabled = busy || gps.state === 'pending';
  const [draft, setDraft] = useState(() => {
    if (initial) return eventDraftFields(initial);
    return { ...newEventDraft(), ...(venues?.length === 1 && eventLocation(venues[0])) };
  });
  const selected = venues?.find((venue) => venue.id === draft.venueId);
  const [image, setImage] = useState<EventImage>();
  const [submitted, setSubmitted] = useState(false);
  const [tablesEdited, setTablesEdited] = useState(Boolean(initial));
  const [daysEdited, setDaysEdited] = useState(Boolean(initial));
  const { tracksKills, tracksFirstBlood, tracksWinMethod, winMethods, maxBracket, ruleTags } =
    draft;
  const patch = (change: Partial<EventDraft>) => setDraft((current) => ({ ...current, ...change }));
  const minTarget = Math.max(1, (initial?.completed ?? 0) + (initial?.activeDates.length ?? 0));
  const today = localDate(draft.timeZone);
  const validate = () =>
    eventDraftErrors(draft, {
      t,
      today,
      minTarget,
      isNew: !initial,
      choosesVenue: Boolean(venues),
      hasVenue: Boolean(selected),
    });
  const errors: EventDraftErrors = submitted ? validate() : {};
  const described = (key: keyof EventDraftErrors) => ({
    'aria-invalid': Boolean(errors[key]),
    'aria-describedby': errors[key] ? `${id}-${key}` : undefined,
  });
  const error = (key: keyof EventDraftErrors) =>
    errors[key] && (
      <span id={`${id}-${key}`} className="app-field-error">
        {errors[key]}
      </span>
    );
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (savingDisabled || addingVenue) return;
    setSubmitted(true);
    if (Object.keys(validate()).length) {
      const element = e.currentTarget;
      requestAnimationFrame(() =>
        element.querySelector<HTMLElement>('[aria-invalid=true]')?.focus(),
      );
      return;
    }
    void onSave(
      {
        ...draft,
        language,
        name: draft.name.trim(),
        information: draft.information.trim(),
        format: draft.format.trim(),
        venue: draft.venue.trim(),
        price: draft.price.trim(),
        province: draft.province.trim(),
        canton: draft.canton.trim(),
        address: draft.address.trim(),
        ...(selected && eventLocation(selected)),
        weekdays: draft.frequency === 'monthly' ? [] : draft.weekdays,
      },
      image,
    );
  }

  function input(
    key: EventInputName,
    label: string,
    options: InputHTMLAttributes<HTMLInputElement> = {},
  ) {
    const value = draft[key];
    return (
      <label>
        {label}
        <input
          className="app-field"
          name={`event-${key}`}
          {...options}
          {...described(key)}
          value={value || ''}
          onChange={(e) => {
            const raw = e.target.value;
            if (key === 'maxTables') setTablesEdited(true);
            if (key === 'maxPlayers' && !tablesEdited)
              patch({ maxTables: raw ? automaticTableCount(Number(raw)) : 0 });
            if (key === 'startsOn' && raw && !daysEdited)
              patch({ weekdays: [new Date(raw).getUTCDay()] });
            patch({
              [key]: options.type === 'number' ? Number(raw) : raw,
            });
          }}
        />
        {error(key)}
      </label>
    );
  }

  const form = { draft, busy, patch, input, error, described };

  return (
    <>
      <form className="app-panel event-form" noValidate onSubmit={submit}>
        <fieldset disabled={busy}>
          <legend>
            <Trophy aria-hidden size={20} />
            {t('app.eventFields.details')}
          </legend>
          <div className="event-form__grid">
            {input('name', t('app.eventFields.name'), {
              autoComplete: 'off',
              required: true,
              maxLength: 100,
              placeholder: t('app.createTournament.namePlaceholder'),
            })}
            {input('format', t('app.createTournament.gameOrFormat'), {
              required: true,
              maxLength: 50,
            })}
          </div>
          {canPublish && (
            <>
              <label>
                {t('app.events.naming')}
                <select
                  className="app-field"
                  name="event-naming"
                  value={draft.naming ?? 'date'}
                  onChange={(e) => patch({ naming: e.target.value as EventDraft['naming'] })}
                >
                  {(['date', 'number', 'name'] as const).map((value) => (
                    <option value={value} key={value}>
                      {t('app.events.names.' + value)}
                    </option>
                  ))}
                </select>
              </label>
              <p className="venue-hint">
                {t('app.events.example', {
                  name: editionName(
                    {
                      ...draft,
                      language,
                      name: draft.name.trim() || t('app.createTournament.namePlaceholder'),
                    },
                    draft.startsOn || today,
                    minTarget,
                  ),
                })}{' '}
                {t('app.events.namingHint')}
              </p>
            </>
          )}
          <label>
            {t('app.eventFields.description')}
            <textarea
              className="app-field"
              rows={3}
              maxLength={2000}
              value={draft.information}
              onChange={(e) => patch({ information: e.target.value })}
            />
          </label>
          <EventImageField saved={initial?.imageUrl} value={image} onChange={setImage} />
          <div className="event-form__grid">
            {input('price', t('app.eventFields.price'), {
              maxLength: 50,
              placeholder: t('app.eventFields.priceHint'),
            })}
            <label>
              {t('app.eventFields.visibility')}
              <select
                value={draft.visibility}
                className="app-field"
                onChange={(e) => patch({ visibility: e.target.value as EventDraft['visibility'] })}
              >
                {visibility.map((v) => (
                  <option value={v} key={v}>
                    {t(`app.eventFields.${v}`)}
                  </option>
                ))}
              </select>
              <span className="venue-hint">{t(`app.eventFields.${draft.visibility}Hint`)}</span>
            </label>
          </div>
        </fieldset>
        <EventScheduleFields
          form={form}
          today={today}
          minTarget={minTarget}
          isNew={!initial}
          onDaysEdited={() => setDaysEdited(true)}
        />
        <EventVenueFields
          form={form}
          venues={venues}
          selected={selected}
          canPublish={canPublish}
          gps={gps}
          onAddVenue={onVenueAdded && (() => setAddingVenue(true))}
        />
        <fieldset disabled={busy}>
          <legend>
            <ScrollText aria-hidden size={20} />
            {t('app.eventFields.tournament')}
          </legend>
          <p>{t('app.eventFields.rulesHint')}</p>
          <div className="event-form__grid event-form__grid--numbers">
            {input('plannedRounds', t('app.createTournament.rounds'), {
              type: 'number',
              min: 1,
              max: 15,
              required: true,
            })}
            {input('maxPlayers', t('app.createTournament.maxPlayersShort'), {
              type: 'number',
              min: 3,
              max: 256,
              required: true,
            })}
            {input('maxTables', t('app.createTournament.maxTablesShort'), {
              type: 'number',
              min: 1,
              max: 64,
              required: true,
            })}
          </div>
          <HouseRulesFields
            value={{
              tracksKills,
              tracksFirstBlood,
              tracksWinMethod,
              winMethods,
              maxBracket,
              ruleTags,
            }}
            onChange={patch}
          />
        </fieldset>
        <div className="event-form__actions">
          <Button
            type="button"
            className="app-button app-button--secondary"
            variant="outline"
            disabled={busy}
            onClick={onCancel}
          >
            {t('app.common.cancel')}
          </Button>
          <Button
            type="submit"
            className={primary}
            disabled={savingDisabled}
            aria-busy={savingDisabled}
          >
            {initial ? t('app.common.save') : t('app.eventFields.create')}
          </Button>
        </div>
      </form>
      {addingVenue && onVenueAdded && (
        <VenueDialog
          venues={venues ?? undefined}
          canPublish={canPublish}
          onClose={() => setAddingVenue(false)}
          onSaved={(venue) => {
            onVenueAdded(venue);
            patch(eventLocation(venue));
            setAddingVenue(false);
          }}
        />
      )}
    </>
  );
}
