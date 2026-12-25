import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTournaments } from '@/state/TournamentContext';
import { ShareButton } from '@/components/ui/ShareButton';
import { publicAppUrl } from '@/lib/publicUrl';
import { useTranslation } from 'react-i18next';
import { MapPinned, Pencil, Plus, Store, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { ConfirmModal } from '@/components/feedback/ConfirmModal';
import { VenueDialog } from '@/components/venues/VenueDialog';
import { VenueLinks } from '@/components/venues/VenueLinks';
import { deleteVenue } from '@/data/venueRepository';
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
  canPublish,
  busy,
  onEdit,
  onDelete,
}: {
  venues: Venue[];
  canPublish: boolean;
  busy: boolean;
  onEdit: (venue: Venue) => void;
  onDelete: (venue: Venue) => void;
}) {
  const { t } = useTranslation();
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
          <div className="events-heading">
            <h2>{venue.name}</h2>
            {canPublish && (
              <span className="events-state">
                {t(venue.isPublic ? 'app.venues.public' : 'app.venues.private')}
              </span>
            )}
          </div>
          <p>{venueAddress(venue)}</p>
          <VenueLinks place={venue} description={venue.name + ', ' + venueAddress(venue)} />
          <div className="events-actions">
            {venue.isPublic && (
              <div className="events-actions venue-card__public">
                <Link className="events-link" to={'/s/' + venue.id}>
                  {t('app.venues.profile')}
                </Link>
                {supabaseConfigured && (
                  <ShareButton title={venue.name} url={publicAppUrl('/s/' + venue.id)} />
                )}
              </div>
            )}
            <Button
              variant="outline"
              className="app-button app-button--secondary"
              disabled={busy}
              aria-label={t('app.venues.edit') + ' · ' + venue.name}
              onClick={() => onEdit(venue)}
            >
              <Pencil aria-hidden size={16} />
              {t('app.common.edit')}
            </Button>
            <Button
              variant="outline"
              className="app-button app-button--danger"
              disabled={busy}
              aria-label={t('app.venues.delete') + ' · ' + venue.name}
              onClick={() => onDelete(venue)}
            >
              <Trash2 aria-hidden size={16} />
              {t('app.common.delete')}
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
