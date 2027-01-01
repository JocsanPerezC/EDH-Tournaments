import { useEffect, useState } from 'react';
import { useTournaments } from '@/state/TournamentContext';
import { useTranslation } from 'react-i18next';
import { MapPinned, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { ConfirmModal } from '@/components/feedback/ConfirmModal';
import { VenueDialog } from '@/components/venues/VenueDialog';
import { deleteVenue } from '@/data/venueRepository';
import { loadVenueFollowers } from '@/data/venueFollowRepository';
import { maxVenuesPerOrganizer } from '@/domain/tournamentLimits';
import type { Venue } from '@/domain/venues';
import { SharedVenues } from '@/features/venues/components/SharedVenues';
import { VenueList } from '@/features/venues/components/VenueList';
import { VenuePeople } from '@/features/venues/components/VenuePeople';
import { VenueRequests } from '@/features/venues/components/VenueRequests';
import { useVenueSharing } from '@/features/venues/useVenueSharing';
import { getUserProfile } from '@/lib/account/userProfile';
import { supabaseConfigured } from '@/lib/supabase/client';
import { useAuth } from '@/state/AuthContext';

type Props = {
  venues: Venue[];
  canPublish: boolean;
  update: (venue: Venue) => void;
  remove: (id: string) => void;
  /** Vuelve a leer las sedes: dejar una ajena puede crear una copia propia. */
  reload: () => void;
};

export function VenuesPage({ venues, canPublish, update, remove, reload }: Props) {
  const { tournaments, refreshTournaments } = useTournaments();
  const { user } = useAuth();
  const { t } = useTranslation();
  const sharing = useVenueSharing(() => {
    reload();
    // Al dejar una sede, los torneos que faltaban quedan sin ella.
    void refreshTournaments();
  });
  const own = venues.filter((venue) => !venue.ownerName);
  const [sharingOf, setSharingOf] = useState<Venue>();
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
            if (own.length >= maxVenuesPerOrganizer) return setFailure('app.venues.limitReached');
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
          {t(failure, { count: maxVenuesPerOrganizer })}
        </p>
      )}
      <VenueRequests
        requests={sharing.requests}
        busy={sharing.busy}
        onAnswer={(request, accept) => void sharing.answer(request, accept)}
      />
      {(own.length > 0 || !sharing.shared.length) && (
        <VenueList
          venues={own}
          followers={followers}
          people={sharing.count}
          onPeople={setSharingOf}
          canPublish={canPublish}
          busy={busy}
          onEdit={(v) => {
            setFailure('');
            edit(v);
          }}
          onDelete={confirm}
        />
      )}
      <SharedVenues
        venues={sharing.shared}
        busy={sharing.busy}
        onLeave={(venue) => void sharing.leave(venue)}
      />
      {sharingOf && (
        <VenuePeople
          venue={sharingOf}
          people={sharing.accepted.filter(({ venueId }) => venueId === sharingOf.id)}
          busy={sharing.busy}
          me={getUserProfile(user)}
          onRevoke={(person) => void sharing.revoke(person)}
          onClose={() => setSharingOf(undefined)}
        />
      )}
      {editing && (
        <VenueDialog
          venues={own}
          canPublish={canPublish}
          onRequested={() => void sharing.reload()}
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
          description={[
            t('app.venues.confirm', { name: pending.name }),
            sharing.count?.[pending.id] && t('app.venues.sharing.deleteHelp'),
          ]
            .filter(Boolean)
            .join(' ')}
          confirmLabel={t('app.venues.delete')}
          destructive
          onClose={() => confirm(undefined)}
          onConfirm={() => void erase(pending)}
        />
      )}
    </div>
  );
}
