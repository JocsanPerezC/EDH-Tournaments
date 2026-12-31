import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmModal } from '@/components/feedback/ConfirmModal';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import type { Venue, VenuePermission } from '@/domain/venues';

/** Quién puede usar una sede propia, y quitarle el permiso. */
export function VenuePeople({
  venue,
  people,
  busy,
  me,
  onRevoke,
  onClose,
}: {
  venue: Venue;
  people: VenuePermission[];
  busy: boolean;
  /** Quien la administra: va primero. */
  me: { nickname: string; avatarUrl?: string };
  onRevoke: (person: VenuePermission) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [removing, setRemoving] = useState<VenuePermission>();
  if (removing)
    return (
      <ConfirmModal
        title={t('app.venues.sharing.removeTitle', { name: removing.name })}
        description={t('app.venues.sharing.removeHelp', { venue: venue.name })}
        confirmLabel={t('app.venues.sharing.removeConfirm')}
        destructive
        onClose={() => setRemoving(undefined)}
        onConfirm={() => {
          onRevoke(removing);
          setRemoving(undefined);
        }}
      />
    );
  return (
    <Modal title={t('app.venues.sharing.peopleTitle', { name: venue.name })} onClose={onClose}>
      <ul className="venue-people">
        <li>
          <Avatar name={me.nickname} src={me.avatarUrl} className="friend-row__avatar" />
          <p>
            <strong>{t('app.venues.sharing.you')}</strong>
            <span>{t('app.venues.sharing.youManage')}</span>
          </p>
        </li>
        {people.map((person) => (
          <li key={person.id}>
            <Avatar
              name={person.name}
              src={person.avatarUrl ?? undefined}
              className="friend-row__avatar"
            />
            <p>
              <strong>{person.name}</strong>
              <span>{t('app.venues.sharing.canUse')}</span>
            </p>
            <Button
              type="button"
              variant="outline"
              className="app-button app-button--danger"
              disabled={busy}
              aria-label={t('app.venues.sharing.removeFor', { name: person.name })}
              onClick={() => setRemoving(person)}
            >
              {t('app.venues.sharing.remove')}
            </Button>
          </li>
        ))}
      </ul>
      {!people.length && <p className="venue-people__none">{t('app.venues.sharing.nobody')}</p>}
    </Modal>
  );
}
