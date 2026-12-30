import { Pencil } from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { VenueLinks } from '@/components/venues/VenueLinks';
import type { AdminProfile, AdminVenue } from '@/data/adminRepository';
import { countryName } from '@/domain/countries';
import { venueAddress } from '@/domain/venues';
import i18n from '@/i18n';

/** Ficha de una sede. La dirección y el contacto solo los ve la superadministración. */
export function AdminVenueDetail({
  venue,
  owner,
  visibility,
  isSuperAdmin,
  onEdit,
  onClose,
}: {
  venue: AdminVenue;
  owner?: AdminProfile;
  visibility: string;
  isSuperAdmin: boolean;
  onEdit: () => void;
  onClose: () => void;
}) {
  const country = countryName(venue.country, i18n.language);
  const reserved = (value: string) =>
    isSuperAdmin ? value || '—' : i18n.t('app.admin.restricted');
  const facts: [string, string][] = [
    [
      i18n.t('app.admin.tournaments.organizer'),
      owner?.displayName ?? i18n.t('app.admin.organizerRemoved'),
    ],
    [i18n.t('app.admin.tournaments.visibility'), visibility],
    [i18n.t('app.admin.tabs.events'), String(venue.eventCount)],
    [i18n.t('app.venues.form.country'), country],
    [i18n.t('app.admin.venues.region'), venue.province || '—'],
    [i18n.t('app.venues.form.canton'), venue.canton],
    [i18n.t('app.admin.venues.district'), reserved(venue.district)],
    [i18n.t('app.admin.venues.address'), reserved(venue.address)],
    [i18n.t('app.admin.venues.phone'), reserved(venue.phone)],
    [i18n.t('app.venues.website'), reserved(venue.website)],
  ];
  return (
    <Modal title={venue.name} onClose={onClose} dialogClassName="venue-dialog">
      <dl className="admin-detail__facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className="break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {isSuperAdmin && (
        <>
          <div className="mt-4">
            <VenueLinks
              place={venue}
              description={`${venue.name}, ${venueAddress(venue, country)}`}
              profile={venue.isPublic ? `/s/${venue.id}` : undefined}
            />
          </div>
          <div className="mt-5 flex justify-end">
            <Button
              type="button"
              variant="outline"
              className="app-button app-button--secondary app-button--icon"
              aria-label={i18n.t('app.venues.edit')}
              title={i18n.t('app.venues.edit')}
              onClick={onEdit}
            >
              <Pencil size={18} aria-hidden />
            </Button>
          </div>
        </>
      )}
    </Modal>
  );
}
