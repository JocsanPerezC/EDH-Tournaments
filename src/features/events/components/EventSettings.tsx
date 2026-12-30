import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Flag, Pause, Play, Trash2 } from 'lucide-react';
import { ConfirmModal } from '@/components/feedback/ConfirmModal';
import { Button } from '@/components/ui/button';
import type { ImageChange } from '@/components/ui/ImageField';
import { showToast } from '@/components/ui/toast';
import { VenueDirectory } from '@/components/venues/VenueDirectory';
import { eventStatus, type EventDetail, type EventDraft } from '@/domain/events';
import { EventForm } from '@/features/events/components/EventForm';

/** Ajustes del evento, como los de un torneo: el formulario y, aparte, pausar, finalizar y eliminar. */
export function EventSettings({
  event,
  busy,
  onChange,
  onDelete,
}: {
  event: EventDetail;
  busy: boolean;
  onChange: (draft: EventDraft, date?: string, image?: ImageChange) => Promise<boolean>;
  onDelete: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState<'end' | 'remove'>();
  const state = eventStatus(event);
  const ended = event.status === 'ended';
  async function save(draft: EventDraft, image?: ImageChange) {
    // El estado se cambia abajo: el formulario puede tener el de antes de pausar.
    const saved = await onChange({ ...draft, status: event.status }, undefined, image);
    if (saved) showToast(t('app.tournament.settingsSaved'));
    return saved;
  }
  return (
    <div className="events-section event-settings">
      <p className="events-note">{t('app.events.editHelp')}</p>
      <VenueDirectory>
        {({ venues, canPublish, update }) => (
          <EventForm
            initial={event}
            canPublish={canPublish}
            venues={venues}
            onVenueAdded={update}
            busy={busy}
            onSave={save}
          />
        )}
      </VenueDirectory>
      <div className="event-columns">
        {!ended && (
          <section className="app-panel events-section">
            <h2>{t('app.events.scheduling')}</h2>
            {state !== 'ended' && (
              <Action
                title={t(state === 'paused' ? 'app.events.paused' : 'app.events.pauseTitle')}
                help={t('app.events.pausedManage')}
              >
                <Button
                  type="button"
                  variant="outline"
                  className="app-button app-button--secondary"
                  disabled={busy}
                  onClick={() =>
                    void onChange({ ...event, status: state === 'paused' ? 'active' : 'paused' })
                  }
                >
                  {state === 'paused' ? (
                    <Play size={16} aria-hidden="true" />
                  ) : (
                    <Pause size={16} aria-hidden="true" />
                  )}
                  {t(state === 'paused' ? 'app.events.resume' : 'app.events.pause')}
                </Button>
              </Action>
            )}
            <Action title={t('app.events.endTitle')} help={t('app.events.endHelp')}>
              <Button
                type="button"
                variant="outline"
                className="app-button app-button--danger"
                disabled={busy}
                onClick={() => setConfirming('end')}
              >
                <Flag size={16} aria-hidden="true" />
                {t('app.events.end')}
              </Button>
            </Action>
          </section>
        )}
        <section className="app-panel events-section">
          <h2>{t('app.common.delete')}</h2>
          <p id="event-remove-help">
            {t(ended ? 'app.events.removeWarning' : 'app.events.removeAfterEnd')}
          </p>
          <Button
            type="button"
            variant="outline"
            className="app-button app-button--danger"
            disabled={busy || !ended}
            aria-describedby="event-remove-help"
            onClick={() => setConfirming('remove')}
          >
            <Trash2 size={16} aria-hidden="true" />
            {t('app.events.remove')}
          </Button>
        </section>
      </div>
      {confirming && (
        <ConfirmModal
          title={t('app.events.' + confirming)}
          confirmLabel={t('app.events.' + confirming)}
          description={
            confirming === 'end'
              ? t('app.events.endHelp')
              : t('app.events.removeHelp', { name: event.name, count: event.tournaments.length })
          }
          destructive
          onClose={() => setConfirming(undefined)}
          onConfirm={() => {
            setConfirming(undefined);
            void (confirming === 'end' ? onChange({ ...event, status: 'ended' }) : onDelete());
          }}
        />
      )}
    </div>
  );
}

function Action({ title, help, children }: { title: string; help: string; children: ReactNode }) {
  return (
    <div className="event-action">
      <h3>{title}</h3>
      <p>{help}</p>
      {children}
    </div>
  );
}
