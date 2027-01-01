import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { field, primary } from '@/components/ui/classes';
import { ImageField, type ImageChange } from '@/components/ui/ImageField';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { VisibilityChoice } from '@/components/ui/VisibilityChoice';
import { FieldError } from '@/components/ui/FieldError';
import { fieldErrorProps } from '@/components/ui/fieldA11y';
import { SimilarVenues } from '@/components/venues/SimilarVenues';
import { VenueLocation } from '@/components/venues/VenueLocation';
import { useEventLocation } from '@/components/venues/useEventLocation';
import { useSimilarVenues } from '@/components/venues/useSimilarVenues';
import { listVenueAreas, type VenueArea } from '@/data/venueRepository';
import { COUNTRIES, countryName, countryOf } from '@/domain/countries';
import {
  newVenueDraft,
  normalizedWebsite,
  validPhone,
  type SimilarVenue,
  type Venue,
  type VenueDraft,
} from '@/domain/venues';

type Props = {
  initial?: Venue;
  /** Las demás sedes del organizador, para abrir el mapa cerca de ellas. */
  venues?: Venue[];
  canPublish?: boolean;
  /** `image` solo llega si se eligió otra foto o se quitó (`null`). */
  onSave: (draft: VenueDraft, image?: ImageChange) => Promise<void>;
  onCancel: () => void;
  /** Con esta función se avisa si la sede ya existe en otra cuenta, y se puede pedir permiso. */
  onAskPermission?: (venue: SimilarVenue) => void;
  busy: boolean;
};

type TextField = Exclude<keyof VenueDraft, 'isPublic' | 'latitude' | 'longitude'>;
const required = ['name', 'country', 'canton'] as const;

export function VenueForm({
  initial,
  venues,
  canPublish,
  onSave,
  onCancel,
  onAskPermission,
  busy,
}: Props) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const gps = useEventLocation();
  const [checking, setChecking] = useState(false);
  const savingDisabled = busy || checking || gps.state === 'pending';
  const [draft, setDraft] = useState<VenueDraft>(() =>
    initial ? { ...initial, country: countryOf(initial) } : newVenueDraft(),
  );
  const country = draft.country ?? '';
  const [areas, setAreas] = useState<VenueArea[]>([]);
  const [image, setImage] = useState<ImageChange>();
  const [submitted, setSubmitted] = useState(false);
  const similar = useSimilarVenues(draft, Boolean(onAskPermission));
  const similarBox = useRef<HTMLElement>(null);
  // Veces que se quiso guardar sin decir si es una de las parecidas: el foco va a la pregunta.
  const [unanswered, setUnanswered] = useState(0);
  useEffect(() => {
    if (unanswered) similarBox.current?.focus();
  }, [unanswered]);
  const patch = (values: Partial<VenueDraft>) => setDraft((prev) => ({ ...prev, ...values }));
  const countries = useMemo(
    () =>
      COUNTRIES.map((value) => ({ value, label: countryName(value, i18n.language) })).sort((a, b) =>
        a.label.localeCompare(b.label, i18n.language),
      ),
    [i18n.language],
  );
  const near = useMemo(
    () =>
      (venues ?? []).flatMap(({ latitude, longitude, ...venue }): [number, number][] =>
        countryOf(venue) === country && latitude !== null && longitude !== null
          ? [[latitude, longitude]]
          : [],
      ),
    [venues, country],
  );
  useEffect(() => {
    if (!country) return;
    let live = true;
    void listVenueAreas(country).then(
      (items) => live && setAreas(items),
      () => {},
    );
    return () => {
      live = false;
      setAreas([]);
    };
  }, [country]);
  // Lo ya escrito en ese país se ofrece al escribir, para no crear «San José» y «San Jose».
  const region = draft.province.trim();
  const suggestions = {
    province: areas.map((area) => area.province),
    canton: areas.filter((area) => !region || area.province === region).map((area) => area.canton),
  };
  const website = normalizedWebsite(draft.website);
  const errors: Partial<Record<TextField, string>> = {};
  for (const key of required) {
    if (!draft[key]?.trim()) errors[key] = 'app.messages.required';
  }
  if (!validPhone(draft.phone)) errors.phone = 'app.venues.form.phoneError';
  if (website === null) errors.website = 'app.venues.form.websiteError';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (savingDisabled) return;
    setSubmitted(true);
    if (website === null || Object.keys(errors).length) {
      const form = event.currentTarget;
      requestAnimationFrame(() =>
        form.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    const venue = {
      ...(canPublish && { isPublic: draft.isPublic === true }),
      name: draft.name.trim(),
      country,
      province: draft.province.trim(),
      canton: draft.canton.trim(),
      district: draft.district.trim(),
      address: draft.address.trim(),
      phone: draft.phone.trim(),
      website,
      latitude: draft.latitude,
      longitude: draft.longitude,
    };
    if (onAskPermission) {
      setChecking(true);
      const repeated = await similar.check();
      setChecking(false);
      if (repeated) return setUnanswered((times) => times + 1);
    }
    await onSave(venue, image);
  }

  function input(key: TextField, maxLength: number, type = 'text') {
    const inputId = id + '-' + key;
    const error = submitted ? errors[key] : undefined;
    const known = key === 'province' || key === 'canton' ? suggestions[key] : [];
    return (
      <div className="venue-field">
        <label htmlFor={inputId}>{t('app.venues.form.' + key)}</label>
        <input
          className={field}
          id={inputId}
          name={'venue-' + key}
          type={type}
          list={known.length ? inputId + '-list' : undefined}
          value={draft[key]}
          onChange={(e) => patch({ [key]: e.target.value })}
          required={required.some((k) => k === key)}
          maxLength={maxLength}
          disabled={busy}
          {...fieldErrorProps(inputId + '-error', error)}
        />
        {known.length > 0 && (
          <datalist id={inputId + '-list'}>
            {[...new Set(known)].filter(Boolean).map((value) => (
              <option value={value} key={value} />
            ))}
          </datalist>
        )}
        <FieldError id={inputId + '-error'} error={error} />
      </div>
    );
  }

  return (
    <form className="venue-form" onSubmit={submit} noValidate autoComplete="off">
      {input('name', 120)}
      {onAskPermission && (
        <SimilarVenues
          ref={similarBox}
          venues={similar.matches}
          disabled={busy}
          onAsk={onAskPermission}
          onDiscard={similar.discard}
        />
      )}
      {canPublish && (
        <VisibilityChoice
          legend={t('app.venues.visibility')}
          options={(['private', 'public'] as const).map((value) => ({
            value,
            label: t('app.venues.' + value),
          }))}
          value={draft.isPublic ? 'public' : 'private'}
          hint={t(draft.isPublic ? 'app.venues.publicHint' : 'app.venues.privateHint')}
          disabled={busy}
          onChange={(value) => patch({ isPublic: value === 'public' })}
        />
      )}
      <div className="venue-form__row form-pairs">
        <div className="venue-field">
          <label htmlFor={id + '-country'}>{t('app.venues.form.country')}</label>
          <SearchSelect
            value={country}
            options={countries}
            onChange={(country) => patch({ country })}
            emptyLabel={t('app.venues.form.noCountry')}
            inputProps={{
              id: id + '-country',
              required: true,
              disabled: busy,
              ...fieldErrorProps(id + '-country-error', submitted ? errors.country : undefined),
            }}
          />
          <FieldError id={id + '-country-error'} error={submitted ? errors.country : undefined} />
        </div>
        {input('province', 80)}
        {input('canton', 80)}
        {input('district', 80)}
      </div>
      {input('address', 300)}
      <VenueLocation
        value={draft}
        country={country}
        near={near}
        onChange={patch}
        disabled={busy}
        gps={gps}
      />
      <div className="venue-form__row form-pairs">
        {input('phone', 30, 'tel')}
        {input('website', 300, 'url')}
      </div>
      <ImageField
        label={t('app.venues.form.image')}
        saved={initial?.imageUrl}
        value={image}
        busy={busy}
        onChange={setImage}
      />
      <div className="venue-form__notice">
        <Info size={18} aria-hidden />
        <p>
          {t(
            !canPublish
              ? 'app.venues.form.visible'
              : draft.isPublic
                ? 'app.venues.publicData'
                : 'app.venues.privateData',
          )}
          {initial && <strong> {t('app.venues.form.changes')}</strong>}
        </p>
      </div>
      <div className="venue-form__actions">
        <Button
          type="button"
          className="app-button app-button--secondary"
          variant="outline"
          onClick={onCancel}
          disabled={busy}
        >
          {t('app.common.cancel')}
        </Button>
        <Button
          type="submit"
          className={primary}
          disabled={savingDisabled}
          aria-busy={savingDisabled}
        >
          {t('app.venues.form.save')}
        </Button>
      </div>
    </form>
  );
}
