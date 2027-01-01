import { useId, useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { useTranslation } from 'react-i18next';
import { Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { companionLink } from '@/domain/companion';
import {
  eventDraftFields,
  localDate,
  newEventDraft,
  type EventDraft,
  type EventSeries,
} from '@/domain/events';
import {
  eventDraftErrors,
  type EventDraftErrors,
  type EventInputName,
} from '@/features/events/eventDraftErrors';
import { EventScheduleFields } from '@/features/events/components/EventScheduleFields';
import { EventVenueFields } from '@/features/events/components/EventVenueFields';
import { VenueDialog } from '@/components/venues/VenueDialog';
import type { ImageChange } from '@/components/ui/ImageField';
import { EventMoreOptions } from '@/features/events/components/EventMoreOptions';
import { useEventLocation } from '@/components/venues/useEventLocation';
import { eventLocation, type Venue } from '@/domain/venues';

type Props = {
  initial?: EventSeries;
  venues: Venue[] | null;
  canPublish?: boolean;
  onVenueAdded?: (venue: Venue) => void;
  busy: boolean;
  /** Resuelve a `true` si se guardó. */
  onSave: (draft: EventDraft, image?: ImageChange) => Promise<unknown>;
  /** Sin él no hay «Cancelar»: en Ajustes el formulario es la pantalla. */
  onCancel?: () => void;
};

/** Campos que viven en «Más opciones»: si uno falla, se despliega. */
const advanced = new Set<keyof EventDraftErrors>([
  'plannedRounds',
  'maxPlayers',
  'maxTables',
  'target',
  'endsOn',
  'companionUrl',
]);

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
  const [image, setImage] = useState<ImageChange>();
  const [submitted, setSubmitted] = useState(false);
  // Al editar se abren: ahí está casi todo lo que se ajusta después de crear el evento.
  const [showMore, setShowMore] = useState(Boolean(initial));
  const [daysEdited, setDaysEdited] = useState(Boolean(initial));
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
      savedRounds: initial?.plannedRounds,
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
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (savingDisabled || addingVenue) return;
    setSubmitted(true);
    const invalid = Object.keys(validate()) as (keyof EventDraftErrors)[];
    if (invalid.length) {
      if (invalid.some((key) => advanced.has(key))) setShowMore(true);
      const element = e.currentTarget;
      requestAnimationFrame(() =>
        element.querySelector<HTMLElement>('[aria-invalid=true]')?.focus(),
      );
      return;
    }
    const saved = await onSave(
      {
        ...draft,
        language,
        name: draft.name.trim(),
        information: draft.information.trim(),
        venue: draft.venue.trim(),
        price: draft.price.trim(),
        companionUrl: companionLink(draft.companionUrl) ?? '',
        province: draft.province.trim(),
        canton: draft.canton.trim(),
        address: draft.address.trim(),
        ...(selected && eventLocation(selected)),
        weekdays: draft.frequency === 'monthly' ? [] : draft.weekdays,
      },
      image,
    );
    if (saved === true) setImage(undefined);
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
      <form className="app-panel event-form" noValidate onSubmit={(e) => void submit(e)}>
        <fieldset disabled={busy}>
          <legend>
            <Trophy aria-hidden size={20} />
            {t('app.eventFields.details')}
          </legend>
          <div className="event-form__grid form-pairs">
            {input('name', t('app.eventFields.name'), {
              autoComplete: 'off',
              required: true,
              maxLength: 100,
              placeholder: t('app.createTournament.namePlaceholder'),
            })}
            {input('price', t('app.eventFields.price'), {
              maxLength: 50,
              placeholder: t('app.eventFields.priceHint'),
            })}
          </div>
        </fieldset>
        <EventScheduleFields
          form={form}
          today={today}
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
        <EventMoreOptions
          form={form}
          errors={errors}
          open={showMore}
          onOpenChange={setShowMore}
          today={today}
          minTarget={minTarget}
          canPublish={canPublish}
          savedImage={initial?.imageUrl}
          savedRounds={initial?.plannedRounds}
          image={image}
          onImageChange={setImage}
        />
        <div className="event-form__actions">
          {onCancel && (
            <Button
              type="button"
              className="app-button app-button--secondary"
              variant="outline"
              disabled={busy}
              onClick={onCancel}
            >
              {t('app.common.cancel')}
            </Button>
          )}
          <Button
            type="submit"
            className={primary}
            disabled={savingDisabled}
            aria-busy={savingDisabled}
          >
            {initial ? t('app.tournament.saveChanges') : t('app.eventFields.create')}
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
