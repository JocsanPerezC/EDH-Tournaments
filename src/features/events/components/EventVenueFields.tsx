import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/Select';
import type { useEventLocation } from '@/components/venues/useEventLocation';
import { VenueLocation } from '@/components/venues/VenueLocation';
import { venueOption } from '@/components/venues/venueOption';
import { countryName, countryOf, foreignCountry, otherZones } from '@/domain/countries';
import { eventLocation, venueAddress, type Venue } from '@/domain/venues';
import type { EventFormTools } from '@/features/events/eventFormTools';

/** Lugar del evento: una sede guardada o, sin sedes (modo demo), los datos escritos a mano. */
export function EventVenueFields({
  form,
  venues,
  selected,
  canPublish,
  gps,
  onAddVenue,
}: {
  form: EventFormTools;
  venues: Venue[] | null;
  selected?: Venue;
  canPublish: boolean;
  gps: ReturnType<typeof useEventLocation>;
  /** Sin esta función no se pueden agregar sedes desde aquí. */
  onAddVenue?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const { draft, busy, patch, input, error, described } = form;
  // Al organizar en otro país, la hora del dispositivo no es la de la sede.
  const action = t(selected ? 'app.venues.unset' : 'app.venues.add');
  const venueZones = selected ? otherZones(countryOf(selected), draft.timeZone) : [];

  return (
    <fieldset disabled={busy}>
      <legend>
        <MapPin aria-hidden size={20} />
        {t('app.eventFields.location')}
      </legend>
      {venues ? (
        <>
          {venues.length > 0 && (
            <div>
              <label className="event-form__label" htmlFor={id}>
                {t('app.eventFields.venue')}
              </label>
              <div className="field-with-action">
                <Select
                  id={id}
                  name="event-venueId"
                  label={t('app.eventFields.venue')}
                  options={venues.map(venueOption)}
                  value={selected?.id ?? ''}
                  placeholder={t('app.venues.choose')}
                  {...described('venueId')}
                  onChange={(venueId) => {
                    const venue = venues.find((v) => v.id === venueId);
                    if (venue) patch(eventLocation(venue));
                  }}
                />
                {/* Un evento tiene un solo lugar: se quita el elegido antes de agregar otro. */}
                {(selected || onAddVenue) && (
                  <Button
                    type="button"
                    className={`app-button app-button--${selected ? 'danger' : 'secondary'} app-button--icon`}
                    variant="outline"
                    aria-label={action}
                    title={action}
                    onClick={() => (selected ? patch({ venueId: undefined }) : onAddVenue?.())}
                  >
                    {selected ? <X aria-hidden size={18} /> : <Plus aria-hidden size={18} />}
                  </Button>
                )}
              </div>
              {error('venueId')}
            </div>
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
          {!venues.length && onAddVenue && (
            <div className="events-actions">
              <Button
                type="button"
                className="app-button app-button--secondary"
                variant="outline"
                {...described('venueId')}
                onClick={onAddVenue}
              >
                <Plus aria-hidden size={16} />
                {t('app.venues.add')}
              </Button>
            </div>
          )}
          {!venues.length && error('venueId')}
        </>
      ) : (
        <>
          {input('venue', t('app.eventFields.venue'), { required: true, maxLength: 120 })}
          <div className="event-form__grid form-pairs">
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
  );
}
