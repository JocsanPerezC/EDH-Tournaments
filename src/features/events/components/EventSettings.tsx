import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Flag, Pause, Pencil, Play, Trash2 } from 'lucide-react';
import { ConfirmModal } from '@/components/feedback/ConfirmModal';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { eventStatus, type EventDetail, type EventDraft } from '@/domain/events';
import { isBracket } from '@/domain/tournamentRules';
import { useSchedule } from '@/features/events/eventProgress';

/** Datos del evento y lo que cambia su programación: pausarlo, finalizarlo o eliminarlo. */
export function EventSettings({
  event,
  busy,
  format,
  onChange,
  onDelete,
}: {
  event: EventDetail;
  busy: boolean;
  format: (date: string) => string;
  onChange: (draft: EventDraft) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState<'end' | 'remove'>();
  const { days, frequency } = useSchedule(event);
  const state = eventStatus(event);
  const ended = event.status === 'ended';
  const bracket = isBracket(event.maxBracket) ? event.maxBracket : undefined;
  const list = (...parts: (string | false | null | undefined)[]) =>
    parts.filter(Boolean).join(' · ');
  const facts: [label: string, value: string][] = [
    [t('app.common.name'), event.name],
    [
      t('app.createTournament.format'),
      list(
        event.format,
        bracket &&
          t('app.tournamentRules.upTo', {
            bracket,
            name: t(`app.tournamentRules.names.${bracket}`),
          }),
      ),
    ],
    [
      t('app.events.eachTournament'),
      list(
        t('app.events.capacity', { count: event.plannedRounds, players: event.maxPlayers }),
        event.price,
      ),
    ],
    [
      t('app.events.when'),
      list(
        frequency,
        days,
        event.startTime,
        event.target !== null && t('app.events.tournamentCount', { count: event.target }),
        event.endsOn && t('app.events.until', { date: format(event.endsOn) }),
      ),
    ],
    [t('app.eventFields.venue'), [event.venue, event.canton].filter(Boolean).join(', ')],
    [t('app.eventFields.visibility'), t('app.eventFields.' + event.visibility)],
    [t('app.events.naming'), t('app.events.names.' + (event.naming ?? 'date'))],
  ];
  return (
    <div className="event-columns">
      <section className="app-panel events-section">
        <div className="events-heading">
          <h2>{t('app.eventFields.details')}</h2>
          <Link
            className={primary}
            to={'/eventos/' + event.id + '/editar'}
            aria-label={t('app.events.edit')}
          >
            <Pencil size={16} aria-hidden="true" />
            {t('app.common.edit')}
          </Link>
        </div>
        <dl className="event-facts">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p className="events-note">{t('app.events.editHelp')}</p>
      </section>
      <div className="events-section">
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
