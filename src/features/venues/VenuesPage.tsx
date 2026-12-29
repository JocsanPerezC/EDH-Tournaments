import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTournaments } from '@/state/TournamentContext';
import { ShareButton } from '@/components/ui/ShareButton';
import { publicAppUrl } from '@/lib/publicUrl';
import { useTranslation } from 'react-i18next';
import {
  ArrowUpRightFromSquare,
  MapPinned,
  Pencil,
  Plus,
  Store,
  Trash2,
  Users,
} from 'lucide-react';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { ConfirmModal } from '@/components/feedback/ConfirmModal';
import { VenueDialog } from '@/components/venues/VenueDialog';
import { VenueLinks } from '@/components/venues/VenueLinks';
import { deleteVenue } from '@/data/venueRepository';
import { loadVenueFollowers } from '@/data/venueFollowRepository';
import { countryName, countryOf, foreignCountry } from '@/domain/countries';
import { venueAddress, type Venue } from '@/domain/venues';
import { supabaseConfigured } from '@/lib/supabase/client';

type Props = {
  venues: Venue[];
  canPublish: boolean;
  update: (venue: Venue) => void;
  remove: (id: string) => void;
};

export function VenuesPage({ venues, canPublish, update, remove }: Props) {
  const { tournaments } = useTournaments();
  const { t } = useTranslation();
  const [editing, edit] = useState<Venue | 'new'>();
  const [pending, confirm] = useState<Venue>();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [followers, setFollowers] = useState<Record<string, number>>({});
  useEffect(() => {
    let live = true;
    // Es un dato extra: si falla, las sedes se muestran sin él.
    void loadVenueFollowers().then(
      (counts) => live && setFollowers(counts),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, []);

  async function erase(venue: Venue) {
    confirm(undefined);
    setBusy(true);
    setFailure('');
    try {
      await deleteVenue(venue.id, tournaments);
      remove(venue.id);
    } catch (error) {
      setFailure(
        error instanceof Error && error.message === 'venue_in_use'
          ? 'app.venues.inUse'
          : 'app.venues.deleteFailed',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="events-page">
      <header className="events-heading">
        <h1>
          <MapPinned aria-hidden />
          {t('app.venues.title')}
        </h1>
        <Button
          type="button"
          className={primary}
          disabled={busy}
          onClick={() => {
            setFailure('');
            edit('new');
          }}
        >
          <Plus size={18} aria-hidden />
          {t('app.venues.add')}
        </Button>
      </header>
      {!supabaseConfigured && <p className="events-note">{t('app.events.demo')}</p>}
      {failure && (
        <p role="alert" className="app-inline-error">
          {t(failure)}
        </p>
      )}
      <VenueList
        venues={venues}
        followers={followers}
        canPublish={canPublish}
        busy={busy}
        onEdit={(v) => {
          setFailure('');
          edit(v);
        }}
        onDelete={confirm}
      />
      {editing && (
        <VenueDialog
          venues={venues}
          canPublish={canPublish}
          initial={editing === 'new' ? undefined : editing}
          onClose={() => edit(undefined)}
          onSaved={(venue) => {
            update(venue);
            edit(undefined);
          }}
        />
      )}
      {pending && (
        <ConfirmModal
          title={t('app.venues.delete')}
          description={t('app.venues.confirm', { name: pending.name })}
          confirmLabel={t('app.venues.delete')}
          destructive
          onClose={() => confirm(undefined)}
          onConfirm={() => void erase(pending)}
        />
      )}
    </div>
  );
}

export function VenueList({
  venues,
  followers = {},
  canPublish,
  busy,
  onEdit,
  onDelete,
}: {
  venues: Venue[];
  /** Cuántos jugadores siguen cada sede, por id. */
  followers?: Record<string, number>;
  canPublish: boolean;
  busy: boolean;
  onEdit: (venue: Venue) => void;
  onDelete: (venue: Venue) => void;
}) {
  const { t, i18n } = useTranslation();
  if (!venues.length)
    return (
      <section className="app-panel events-empty">
        <Store size={42} aria-hidden />
        <h2>{t('app.venues.empty')}</h2>
        <p>{t('app.venues.intro')}</p>
      </section>
    );
  return (
    <ul className="events-cards">
      {venues.map((venue) => (
        <li className="app-panel events-section venue-card" key={venue.id}>
          {venue.imageUrl && (
            <img className="venue-card__photo" src={venue.imageUrl} alt="" loading="lazy" />
          )}
          <div className="venue-card__top">
            {!venue.imageUrl && (
              <span className="venue-card__icon" aria-hidden="true">
                <Store size={20} />
              </span>
            )}
            <div className="venue-card__name">
              <h2>
                {venue.isPublic ? <Link to={'/s/' + venue.id}>{venue.name}</Link> : venue.name}
              </h2>
              {canPublish && (
                <small>{t(venue.isPublic ? 'app.venues.public' : 'app.venues.private')}</small>
              )}
            </div>
            <div className="venue-card__tools">
              {venue.isPublic && supabaseConfigured && (
                <ShareButton
                  className="app-button app-button--quiet"
                  title={venue.name}
                  url={publicAppUrl('/s/' + venue.id)}
                />
              )}
              <ActionMenu
                label={t('app.common.optionsFor', { name: venue.name })}
                className="app-button app-button--icon app-button--quiet"
                actions={[
                  ...(venue.isPublic
                    ? [
                        {
                          label: t('app.venues.profile'),
                          icon: ArrowUpRightFromSquare,
                          to: '/s/' + venue.id,
                        },
                      ]
                    : []),
                  {
                    label: t('app.venues.edit'),
                    icon: Pencil,
                    disabled: busy,
                    onSelect: () => onEdit(venue),
                  },
                  {
                    label: t('app.venues.delete'),
                    icon: Trash2,
                    danger: true,
                    disabled: busy,
                    onSelect: () => onDelete(venue),
                  },
                ]}
              />
            </div>
          </div>
          <div className="venue-card__details">
            <p>{venueAddress(venue, foreignCountry(venue, i18n.language))}</p>
            {venue.isPublic && followers[venue.id] > 0 && (
              <p className="venue-card__followers">
                <Users size={16} aria-hidden="true" />
                {t('app.venues.followers', { count: followers[venue.id] })}
              </p>
            )}
          </div>
          <VenueLinks
            place={venue}
            description={
              venue.name + ', ' + venueAddress(venue, countryName(countryOf(venue), i18n.language))
            }
          />
        </li>
      ))}
    </ul>
  );
}
