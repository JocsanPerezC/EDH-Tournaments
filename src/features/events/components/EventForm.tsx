import { useId, useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarDays, Plus, ScrollText, X, MapPin, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { SearchSelect } from '@/components/ui/FilterControls';
import { HouseRulesFields } from '@/components/tournament/HouseRulesFields';
import {
  editionName,
  eventDraftFields,
  localDate,
  newEventDraft,
  type EventDraft,
  type EventSeries,
} from '@/domain/events';
import { automaticTableCount, validateTournamentSetup } from '@/domain/tournamentSetup';
import { countryName, countryOf, foreignCountry, otherZones } from '@/domain/countries';
import { VenueDialog } from '@/components/venues/VenueDialog';
import { VenueLocation } from '@/components/venues/VenueLocation';
import { EventImageField, type EventImage } from '@/features/events/components/EventImageField';
import { useEventLocation } from '@/components/venues/useEventLocation';
import { eventLocation, venueAddress, type Venue } from '@/domain/venues';

type Props = {
  initial?: EventSeries;
  venues: Venue[] | null;
  canPublish?: boolean;
  onVenueAdded?: (venue: Venue) => void;
  busy: boolean;
  onSave: (draft: EventDraft, image?: EventImage) => Promise<void>;
  onCancel: () => void;
};

const weekdays = [1, 2, 3, 4, 5, 6, 0];
const frequencies = ['weekly', 'biweekly', 'monthly'] as const;
const visibility = ['public', 'unlisted', 'private'] as const;
const zones = Intl.supportedValuesOf?.('timeZone') ?? ['America/Costa_Rica'];
type InputName =
  | 'name'
  | 'format'
  | 'price'
  | 'venue'
  | 'address'
  | 'province'
  | 'canton'
  | 'plannedRounds'
  | 'maxPlayers'
  | 'maxTables'
  | 'target'
  | 'startsOn'
  | 'endsOn'
  | 'startTime';
type Errors = Partial<Record<InputName | 'weekdays' | 'venueId', string>>;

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
  // Al organizar en otro país, la hora del dispositivo no es la de la sede.
  const venueZones = selected ? otherZones(countryOf(selected), draft.timeZone) : [];
  const [image, setImage] = useState<EventImage>();
  const [submitted, setSubmitted] = useState(false);
  const [tablesEdited, setTablesEdited] = useState(Boolean(initial));
  const [daysEdited, setDaysEdited] = useState(Boolean(initial));
  const { tracksKills, tracksFirstBlood, tracksWinMethod, winMethods, maxBracket, ruleTags } =
    draft;
  const patch = (change: Partial<EventDraft>) => setDraft((current) => ({ ...current, ...change }));
  const duration = draft.target !== null ? 'target' : draft.endsOn !== null ? 'date' : 'forever';
  const minTarget = Math.max(1, (initial?.completed ?? 0) + (initial?.activeDates.length ?? 0));
  const today = localDate(draft.timeZone);
  const zoneOptions = [...new Set([draft.timeZone, 'UTC', ...zones])]
    .sort()
    .map((value) => ({ value, label: value.replaceAll('_', ' ') }));
  const weekday = (day: number, style: 'short' | 'long') =>
    new Date(Date.UTC(2023, 0, day + 1)).toLocaleDateString(i18n.language, {
      weekday: style,
      timeZone: 'UTC',
    });

  function validate() {
    const errors: Errors = {};
    const required = t('app.messages.required');
    for (const k of ['name', 'format', 'startsOn', 'startTime'] as const) {
      if (!draft[k].trim()) errors[k] = required;
    }
    if (venues) {
      if (!selected) errors.venueId = t('app.venues.required');
    } else {
      for (const key of ['venue', 'province', 'canton'] as const) {
        if (!draft[key].trim()) errors[key] = required;
      }
    }
    if (!initial && draft.startsOn && draft.startsOn < today)
      errors.startsOn = t('app.eventFields.past');
    if (draft.frequency !== 'monthly' && !draft.weekdays.length)
      errors.weekdays = t('app.eventFields.chooseDays');
    if (draft.endsOn !== null && (!draft.endsOn || draft.endsOn < draft.startsOn))
      errors.endsOn = t('app.eventFields.endError');
    const integer = (
      name: 'plannedRounds' | 'maxPlayers' | 'maxTables' | 'target',
      min: number,
      max: number,
    ) => {
      const value = draft[name];
      if (value !== null && (!Number.isInteger(value) || value < min || value > max))
        errors[name] = t('app.eventFields.range', { min, max });
    };
    integer('plannedRounds', 1, 15);
    integer('maxPlayers', 3, 256);
    integer('maxTables', 1, 64);
    integer('target', minTarget, 500);
    const { maxPlayers: players, maxTables: tables, plannedRounds: rounds } = draft;
    const setup = validateTournamentSetup({ players, tables, rounds });
    if (!setup.valid && !errors.maxPlayers && !errors.maxTables) {
      if (setup.reason === 'fewPlayers')
        errors.maxTables = t('app.createTournament.tooFewPlayersForTables', {
          tables,
          minimum: tables * 3,
        });
      if (setup.reason === 'manyPlayers')
        errors.maxTables = t('app.createTournament.tooManyPlayersForTables', {
          tables,
          maximum: tables * 5,
          minimumTables: setup.minimumTables,
        });
    }
    return errors;
  }
  const errors: Errors = submitted ? validate() : {};
  const described = (key: keyof Errors) => ({
    'aria-invalid': Boolean(errors[key]),
    'aria-describedby': errors[key] ? `${id}-${key}` : undefined,
  });
  const error = (key: keyof Errors) =>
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
      const form = e.currentTarget;
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid=true]')?.focus());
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
    key: InputName,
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
        <fieldset disabled={busy}>
          <legend>
            <CalendarDays aria-hidden size={20} />
            {t('app.eventFields.schedule')}
          </legend>
          <div className="event-form__grid">
            {input('startsOn', t('app.eventFields.startsOn'), {
              required: true,
              type: 'date',
              min: initial ? undefined : today,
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
                        setDaysEdited(true);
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
        <fieldset disabled={busy}>
          <legend>
            <MapPin aria-hidden size={20} />
            {t('app.eventFields.location')}
          </legend>
          {venues ? (
            <>
              {venues.length > 0 && (
                <label>
                  {t('app.eventFields.venue')}
                  <select
                    className="app-field"
                    required
                    name="event-venueId"
                    value={selected?.id ?? ''}
                    {...described('venueId')}
                    onChange={(e) => {
                      const venue = venues.find((v) => v.id === e.target.value);
                      if (venue) patch(eventLocation(venue));
                    }}
                  >
                    <option disabled value="">
                      {t('app.venues.choose')}
                    </option>
                    {venues.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} · {v.district || v.canton}
                        {v.address ? ' · ' + v.address : ''}
                      </option>
                    ))}
                  </select>
                  {error('venueId')}
                </label>
              )}
              {selected && venueZones.length > 0 && (
                <div className="events-note event-form__zone" role="status">
                  <p>
                    {t('app.eventFields.otherZone', {
                      zone: draft.timeZone.replaceAll('_', ' '),
                      country: countryName(countryOf(selected), i18n.language),
                    })}
                  </p>
                  {venueZones.length <= 4 && (
                    <div className="events-actions">
                      {venueZones.map((timeZone) => (
                        <Button
                          type="button"
                          key={timeZone}
                          className="app-button app-button--secondary"
                          variant="outline"
                          onClick={() => patch({ timeZone })}
                        >
                          {t('app.eventFields.useZone', { zone: timeZone.replaceAll('_', ' ') })}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {selected && (
                <p>
                  {venueAddress(selected, foreignCountry(selected, i18n.language))}{' '}
                  {canPublish && (
                    <> · {t(selected.isPublic ? 'app.venues.public' : 'app.venues.private')}</>
                  )}
                </p>
              )}
              {canPublish && selected && !selected.isPublic && <p>{t('app.venues.privateData')}</p>}
              {!venues.length && <p>{t('app.venues.intro')}</p>}
              {/* Un evento tiene un solo lugar: se quita el elegido antes de agregar otro. */}
              {(selected || onVenueAdded) && (
                <div className="events-actions">
                  <Button
                    type="button"
                    className={'app-button app-button--' + (selected ? 'danger' : 'secondary')}
                    variant="outline"
                    {...(!venues.length && described('venueId'))}
                    onClick={() =>
                      selected ? patch({ venueId: undefined }) : setAddingVenue(true)
                    }
                  >
                    {selected ? <X aria-hidden size={16} /> : <Plus aria-hidden size={16} />}
                    {t(selected ? 'app.venues.unset' : 'app.venues.add')}
                  </Button>
                </div>
              )}
              {!venues.length && error('venueId')}
            </>
          ) : (
            <>
              {input('venue', t('app.eventFields.venue'), { required: true, maxLength: 120 })}
              <div className="event-form__grid">
                {input('province', t('app.eventFields.province'), {
                  required: true,
                  maxLength: 80,
                })}
                {input('canton', t('app.eventFields.canton'), { required: true, maxLength: 80 })}
              </div>
              {input('address', t('app.eventFields.address'), { maxLength: 300 })}
              <VenueLocation value={draft} onChange={patch} disabled={busy} gps={gps} />
            </>
          )}
        </fieldset>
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
