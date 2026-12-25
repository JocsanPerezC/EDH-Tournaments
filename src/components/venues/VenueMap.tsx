import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  divIcon,
  map,
  marker,
  tileLayer,
  control,
  type LatLng,
  type Map,
  type Marker,
} from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { VenuePoint } from '@/domain/venues';

type Props = {
  value: VenuePoint;
  country?: string;
  /** Otras sedes en ese país: sin punto marcado, el mapa se abre donde están. */
  near?: [number, number][];
  onChange: (point: VenuePoint) => void;
  disabled: boolean;
};

export default function VenueMap({ value, country = '', near, onChange, disabled }: Props) {
  const { t } = useTranslation();
  const hintId = useId();
  const container = useRef<HTMLDivElement>(null);
  const instance = useRef<Map | null>(null);
  const pin = useRef<Marker | null>(null);
  const shown = useRef('');
  const [failed, setFailed] = useState(false);
  const { latitude, longitude } = value;

  useEffect(() => {
    const element = container.current!;
    const view = map(element, {
      zoomControl: false,
      minZoom: 2,
      zoomAnimation: false,
      fadeAnimation: false,
      markerZoomAnimation: false,
      inertia: false,
    });
    instance.current = view;
    control
      .zoom({ zoomInTitle: t('app.venues.zoomIn'), zoomOutTitle: t('app.venues.zoomOut') })
      .addTo(view);
    view.attributionControl.setPrefix(false);
    tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    })
      .on('tileerror', () => setFailed(true))
      .on('tileload', () => setFailed(false))
      .addTo(view);
    const size = new ResizeObserver(() => view.invalidateSize());
    size.observe(element);
    return () => {
      size.disconnect();
      view.remove();
      instance.current = null;
      pin.current = null;
    };
  }, [t]);

  useEffect(() => {
    const view = instance.current!;
    pin.current?.remove();
    const moved = shown.current !== country;
    shown.current = country;
    if (latitude === null || longitude === null) {
      // Al quitar el punto el mapa no se mueve; al cambiar de país, sí.
      if (view.getZoom() !== undefined && !moved) return;
      if (near?.length) view.fitBounds(near, { padding: [40, 40], maxZoom: 12, animate: false });
      else if (country === 'CR') view.setView([9.95, -84.1], 7);
      else view.setView([15, 0], 2);
      return;
    }
    const point: [number, number] = [latitude, longitude];
    if (!view.getZoom() || view.getZoom() < 13 || !view.getBounds().contains(point))
      view.setView(point, 16);
    pin.current = marker(point, {
      icon: divIcon({ className: 'venue-map__pin', iconSize: [24, 24], iconAnchor: [12, 24] }),
      interactive: false,
      keyboard: false,
    }).addTo(view);
  }, [latitude, longitude, country, near, t]);

  useEffect(() => {
    const view = instance.current!;
    function choose({ latlng }: { latlng: LatLng }) {
      if (disabled) return;
      const { lat, lng } = latlng.wrap();
      if (Math.abs(lat) > 90) return;
      onChange({ latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)) });
    }
    view.on('click', choose);
    return () => {
      view.off('click', choose);
    };
  }, [disabled, onChange, t]);

  return (
    <>
      <p id={hintId}>{t('app.venues.mapHint')}</p>
      <div
        className="venue-map"
        ref={container}
        role="region"
        aria-label={t('app.venues.pick')}
        aria-describedby={hintId}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || event.target !== event.currentTarget) return;
          event.preventDefault();
          const view = instance.current;
          if (view) view.fire('click', { latlng: view.getCenter() });
        }}
      />
      {failed && (
        <span role="alert" className="app-field-error">
          {t('app.venues.mapFailed')}
        </span>
      )}
    </>
  );
}
