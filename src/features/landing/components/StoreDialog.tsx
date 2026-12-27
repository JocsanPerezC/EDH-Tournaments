import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal } from '@/components/ui/modal';
import { VenueLinks } from '@/components/venues/VenueLinks';
import { getPublicVenue } from '@/data/venueRepository';
import { countryName, countryOf, foreignCountry } from '@/domain/countries';
import { venueAddress, type PublicVenue } from '@/domain/venues';

type Props = { store: { id: string; name: string }; onClose: () => void };

/** Dónde queda una tienda, sin salir del landing. El teléfono y los torneos solo van en su página. */
export function StoreDialog({ store, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const [venue, setVenue] = useState<PublicVenue>();
  const [failure, setFailure] = useState('');
  useEffect(() => {
    let live = true;
    void getPublicVenue(store.id, []).then(
      (data) => {
        if (!live) return;
        setVenue(data);
        setFailure(data ? '' : 'app.venues.notFound');
      },
      () => {
        if (live) setFailure('app.venues.profileFailed');
      },
    );
    return () => {
      live = false;
    };
  }, [store.id]);

  return (
    <Modal
      title={store.name}
      description={venue && venueAddress(venue, foreignCountry(venue, i18n.language))}
      onClose={onClose}
      dialogClassName="store-dialog"
    >
      {failure ? (
        <p className="app-inline-error" role="alert">
          {t(failure)}
        </p>
      ) : !venue ? (
        <p role="status">{t('app.common.loading')}</p>
      ) : (
        <div className="store-dialog__body">
          {venue.imageUrl && (
            <img src={venue.imageUrl} alt={t('app.venues.imageAlt', { name: venue.name })} />
          )}
          <VenueLinks
            place={{ ...venue, phone: '' }}
            description={
              venue.name + ', ' + venueAddress(venue, countryName(countryOf(venue), i18n.language))
            }
          />
        </div>
      )}
    </Modal>
  );
}
