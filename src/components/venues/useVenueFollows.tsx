import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { dismissToast, showToast } from '@/components/ui/toast';
import { loadFollowedVenues, setVenueFollow } from '@/data/venueFollowRepository';
import type { Venue } from '@/domain/venues';

export type VenueFollows = {
  /** Las que sigue la cuenta, primero la última. */
  venues: Venue[];
  toggle: (venue: Venue) => void;
};

/** Tiempo para leer un aviso y alcanzar su botón. */
const ACTION_TIME = 7000;

/**
 * Sedes que sigue la cuenta. `follows` falta si no se pueden seguir: no es un jugador, falta la
 * migración o no cargaron. Es un extra, así que la pantalla se muestra igual sin él.
 */
export function useVenueFollows(enabled: boolean) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [venues, setVenues] = useState<Venue[]>();
  const [ready, setReady] = useState(!enabled);
  const saving = useRef(new Set<string>());

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    void loadFollowedVenues()
      .catch(() => undefined)
      .then((items) => {
        if (!live) return;
        setVenues(items);
        setReady(true);
      });
    return () => {
      live = false;
    };
  }, [enabled]);

  /** Se ve al momento; si no se pudo guardar, vuelve a como estaba. */
  async function change(venue: Venue, follow: boolean) {
    if (saving.current.has(venue.id)) return;
    saving.current.add(venue.id);
    const show = (on: boolean) =>
      setVenues((items = []) => {
        const others = items.filter((item) => item.id !== venue.id);
        return on ? [venue, ...others] : others;
      });
    show(follow);
    try {
      await setVenueFollow(venue.id, follow);
    } catch {
      show(!follow);
      showToast(t('app.venues.follow.failed'), true);
      return;
    } finally {
      saving.current.delete(venue.id);
    }
    const { name } = venue;
    const toast = showToast(
      <>
        {t(follow ? 'app.venues.follow.started' : 'app.venues.follow.stopped', { name })}
        <button
          type="button"
          className="app-toast__action"
          onClick={() => {
            dismissToast(toast);
            if (follow) navigate('/eventos');
            else void change(venue, true);
          }}
        >
          {t(follow ? 'app.venues.follow.explore' : 'app.venues.follow.undo')}
        </button>
      </>,
      false,
      ACTION_TIME,
    );
  }

  const follows: VenueFollows | undefined = venues && {
    venues,
    toggle: (venue) => void change(venue, !venues.some((item) => item.id === venue.id)),
  };
  return { ready, follows };
}
