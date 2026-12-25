import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  control,
  divIcon,
  map,
  marker,
  tileLayer,
  layerGroup,
  type Map,
  type Point,
} from 'leaflet';
import 'leaflet/dist/leaflet.css';

export type ExplorerPin = {
  coords: [number, number];
  name: string;
  detail: string;
  href: string;
};

type Cluster = { pixel: Point; pins: ExplorerPin[]; content: HTMLElement };

// Agrupar en pantalla evita que una sede oculte otra y permite abrir varias
// jornadas en un mismo lugar. Al acercar el mapa se separan los puntos cercanos.
function clusters(view: Map, pins: ExplorerPin[]) {
  const groups: Cluster[] = [];
  for (const pin of pins) {
    const pixel = view.project(pin.coords);
    const group = groups.find((g) => g.pixel.distanceTo(pixel) < 40);
    if (group) group.pins.push(pin);
    else groups.push({ pixel, pins: [pin], content: document.createElement('div') });
  }
  return groups;
}

export default function ExplorerMap({
  pins,
  focus,
}: {
  pins: ExplorerPin[];
  /** Los cercanos al lugar elegido. Si hay, el mapa se abre ahí y no en todos los países. */
  focus: ExplorerPin[];
}) {
  const { t } = useTranslation();
  const container = useRef<HTMLDivElement>(null);
  const view = useRef<Map | null>(null);
  const [groups, setGroups] = useState<Cluster[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const instance = map(container.current!, {
      zoomControl: false,
      minZoom: 2,
      zoomAnimation: false,
      markerZoomAnimation: false,
      fadeAnimation: false,
      inertia: false,
    });
    view.current = instance;
    control
      .zoom({ zoomInTitle: t('app.venues.zoomIn'), zoomOutTitle: t('app.venues.zoomOut') })
      .addTo(instance);
    instance.attributionControl.setPrefix(false);
    tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    })
      .on('tileerror', () => setFailed(true))
      .on('tileload', () => setFailed(false))
      .addTo(instance);
    const observer = new ResizeObserver(() => instance.invalidateSize());
    observer.observe(container.current!);
    return () => {
      observer.disconnect();
      instance.remove();
      view.current = null;
    };
  }, [t]);

  useEffect(() => {
    const instance = view.current!;
    // La posición del jugador se usa solo para ordenar la lista en su navegador.
    instance.fitBounds(
      (focus.length ? focus : pins).map((pin) => pin.coords),
      { padding: [44, 48], maxZoom: 16, animate: false },
    );
    const markers = layerGroup().addTo(instance);
    function renderPins() {
      markers.clearLayers();
      const groups = clusters(instance, pins);
      for (const group of groups) {
        const first = group.pins[0];
        const count = group.pins.length;
        const label = count > 1 ? t('app.eventFields.cluster', { count }) : first.name;
        const pin = marker(first.coords, {
          title: label,
          alt: label,
          riseOnHover: true,
          icon: divIcon({
            className: count > 1 ? 'explorer-map__cluster' : 'venue-map__pin',
            html: count > 1 ? String(count) : false,
            iconSize: [32, 32],
            iconAnchor: count > 1 ? [16, 16] : [16, 32],
          }),
        }).addTo(markers);
        pin.getElement()?.setAttribute('aria-label', label);
        pin.bindPopup(group.content, {
          className: 'explorer-map__popup',
          maxWidth: 210,
          maxHeight: 180,
          offset: [0, -17],
          // Deja libres los botones de zoom, en la esquina superior izquierda.
          autoPanPaddingTopLeft: [56, 20],
          autoPanPaddingBottomRight: [16, 32],
        });
        pin.on('popupopen', () => {
          const close = pin.getPopup()?.getElement()?.querySelector('.leaflet-popup-close-button');
          close?.setAttribute('aria-label', t('app.common.close'));
          group.content.querySelector('a')?.focus({ preventScroll: true });
        });
      }
      setGroups(groups);
    }
    renderPins();
    instance.on('zoomend', renderPins);
    return () => {
      instance.off('zoomend', renderPins);
      markers.remove();
    };
  }, [pins, focus, t]);

  return (
    <>
      <div
        ref={container}
        role="region"
        aria-label={t('app.eventFields.map')}
        className="explorer-map"
      />
      {groups.map(({ pins, content }) =>
        createPortal(
          pins.map((pin) => (
            <Link to={pin.href} key={pin.href}>
              <strong>{pin.name}</strong>
              <span>{pin.detail}</span>
            </Link>
          )),
          content,
          pins[0].href,
        ),
      )}
      {failed && (
        <p role="alert" className="app-field-error">
          {t('app.eventFields.mapFailed')}
        </p>
      )}
    </>
  );
}
