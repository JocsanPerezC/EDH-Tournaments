import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LocateFixed, MapPin, MapPinned, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { useEventLocation } from '@/components/venues/useEventLocation';
import type { VenuePoint } from '@/domain/venues';

function MapUnavailable() {
  const { t } = useTranslation();
  return (
    <p role="alert" className="app-field-error">
      {t('app.venues.mapFailed')}
    </p>
  );
}

const VenueMap = lazy(() =>
  import('@/components/venues/VenueMap').catch(() => ({ default: MapUnavailable })),
);

type Props = {
  value: VenuePoint;
  country?: string;
  near?: [number, number][];
  gps: ReturnType<typeof useEventLocation>;
  onChange: (point: VenuePoint) => void;
  disabled: boolean;
};

export function VenueLocation({ value, country, near, onChange, disabled, gps }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { state, locate } = gps;
  const selected = value.latitude !== null && value.longitude !== null;
  const waiting = state === 'pending';
  const locked = waiting || disabled;
  return (
    <div className="venue-location">
      <strong>
        <MapPin aria-hidden size={18} />
        {t('app.venues.point')}
      </strong>
      <p>{t('app.venues.pointHint')}</p>
      <div className="events-actions">
        <Button
          type="button"
          className="app-button app-button--secondary"
          variant="outline"
          aria-expanded={open}
          disabled={locked}
          onClick={() => setOpen(!open)}
        >
          <MapPinned aria-hidden size={16} />
          {t(open ? 'app.venues.hideMap' : selected ? 'app.venues.adjust' : 'app.venues.pick')}
        </Button>
        <Button
          type="button"
          className="app-button app-button--secondary"
          variant="outline"
          disabled={locked}
          onClick={() =>
            locate(({ latitude, longitude }) => {
              onChange({
                latitude: Number(latitude.toFixed(6)),
                longitude: Number(longitude.toFixed(6)),
              });
              setOpen(true);
            })
          }
        >
          <LocateFixed aria-hidden size={16} />
          {t(waiting ? 'app.eventFields.locating' : 'app.eventFields.useHere')}
        </Button>
      </div>
      {state === 'unavailable' && (
        <span role="alert" className="app-field-error">
          {t('app.venues.noGps')}
        </span>
      )}
      {open && (
        <Suspense fallback={<p role="status">{t('app.common.loading')}</p>}>
          <VenueMap
            value={value}
            country={country}
            near={near}
            onChange={onChange}
            disabled={locked}
          />
        </Suspense>
      )}
      <div role="status" className="events-actions">
        {selected && (
          <>
            <span>{t('app.venues.marked')}</span>
            <Button
              type="button"
              variant="outline"
              className="app-button app-button--danger"
              disabled={locked}
              onClick={() => onChange({ latitude: null, longitude: null })}
            >
              <X size={16} aria-hidden />
              {t('app.venues.clear')}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
