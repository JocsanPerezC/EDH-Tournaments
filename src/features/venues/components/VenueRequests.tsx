import { useTranslation } from 'react-i18next';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import type { VenuePermission } from '@/domain/venues';

/** Organizadores que piden usar una sede propia. */
export function VenueRequests({
  requests,
  busy,
  onAnswer,
}: {
  requests: VenuePermission[];
  busy: boolean;
  onAnswer: (request: VenuePermission, accept: boolean) => void;
}) {
  const { t } = useTranslation();
  if (!requests.length) return null;
  return (
    <ul className="venue-requests">
      {requests.map((request) => {
        const title = t('app.venues.sharing.request', {
          name: request.name,
          venue: request.venueName,
        });
        return (
          <li key={request.id}>
            <Avatar
              name={request.name}
              src={request.avatarUrl ?? undefined}
              className="friend-row__avatar"
            />
            <div>
              <h2 id={'solicitud-' + request.id}>{title}</h2>
              {request.message && <blockquote>{request.message}</blockquote>}
              <p>{t('app.venues.sharing.requestHelp')}</p>
              <div className="events-actions">
                <Button
                  type="button"
                  className={primary}
                  disabled={busy}
                  aria-describedby={'solicitud-' + request.id}
                  onClick={() => onAnswer(request, true)}
                >
                  {t('app.venues.sharing.accept')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="app-button app-button--secondary"
                  disabled={busy}
                  aria-describedby={'solicitud-' + request.id}
                  onClick={() => onAnswer(request, false)}
                >
                  {t('app.venues.sharing.reject')}
                </Button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
