import { useId, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowUpRight,
  CalendarDays,
  Pause,
  Pencil,
  Play,
  Flag,
  History,
  Info,
  MapPin,
  Trophy,
  Trash2,
  RefreshCw,
  ArrowUpRightFromSquare,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { VenueLinks } from '@/components/venues/VenueLinks';
import { countryName, countryOf, foreignCountry } from '@/domain/countries';
import { venueAddress } from '@/domain/venues';
import { TabList } from '@/components/ui/TabList';
import { ShareButton } from '@/components/ui/ShareButton';
import { ActionMenu, type MenuAction } from '@/components/ui/ActionMenu';
import { TournamentRuleTags } from '@/components/tournament/TournamentRuleTags';
import { ConfirmModal } from '@/components/feedback/ConfirmModal';
import {
  eventStatus,
  eventTime,
  hasStarted,
  upcomingDates,
  type EventDetail,
  type EventDraft,
  type EventSeries,
} from '@/domain/events';
import { eventStandings } from '@/domain/eventStandings';
import { publicAppUrl } from '@/lib/publicUrl';
import { supabaseConfigured } from '@/lib/supabase/client';
import { EventHero } from '@/features/events/components/EventHero';
import { EventMoment } from '@/features/events/components/EventMoment';
import { SeasonPath } from '@/features/events/components/SeasonPath';
import { EventResults } from '@/features/events/components/EventResults';

function useEventDate() {
  const { i18n } = useTranslation();
  const formatter = new Intl.DateTimeFormat(i18n.language, {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return (date: string) => formatter.format(new Date(date));
}
function EventState({ state }: { state: string }) {
  const { t } = useTranslation();
  return <span className={'events-state is-' + state}>{t('app.events.' + state)}</span>;
}
function useProgress(event: EventSeries) {
  const { t } = useTranslation();
  return event.target
    ? t('app.events.progress', { count: event.completed, target: event.target })
    : t('app.events.played', { count: event.completed });
}
function Progress({ event }: { event: EventSeries }) {
  return <span>{useProgress(event)}</span>;
}

export function EventCards({ events }: { events: EventSeries[] }) {
  const { t } = useTranslation();
  const format = useEventDate();
  if (!events.length)
    return (
      <section className="app-panel events-empty">
        <CalendarDays aria-hidden size={42} />
        <h2>{t('app.events.noEvents')}</h2>
        <p>{t('app.events.intro')}</p>
      </section>
    );
  const cards = events
    .map((event) => ({ event, next: upcomingDates(event, 1)[0] }))
    .sort((a, b) => (a.next ?? 'z').localeCompare(b.next ?? 'z'));
  return (
    <ul className="events-cards">
      {cards.map(({ event, next }) => (
        <li key={event.id}>
          <Link className="app-panel events-card" to={'/eventos/' + event.id}>
            {event.imageUrl && (
              <img className="event-cover" src={event.imageUrl} alt="" loading="lazy" />
            )}
            <div className="events-heading">
              <EventState state={eventStatus(event)} />
              <ArrowUpRight aria-hidden />
            </div>
            <h2>{event.name}</h2>
            <p>
              {event.venue} · {event.format}
            </p>
            <strong>
              <CalendarDays size={18} aria-hidden />
              {next ? format(next) + ' · ' + eventTime(event, next) : t('app.events.noDates')}
            </strong>
            <Progress event={event} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

type Props = {
  event: EventDetail;
  busy: boolean;
  onEdit: () => void;
  onChange?: (draft: EventDraft, date?: string) => Promise<void>;
  onDelete?: () => Promise<void>;
  onReload?: () => void;
  back?: { to: string; label: string };
};
const secondary = 'app-button app-button--secondary';
export function EventBoard({ event, busy, onEdit, onChange, onDelete, onReload, back }: Props) {
  const { t, i18n } = useTranslation();
  const format = useEventDate();
  const [limit, setLimit] = useState(6);
  const panelId = useId();
  // La pestaña vive en la URL para conservarla al actualizar o volver de un torneo.
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab');
  const view = tab === 'standings' || tab === 'history' ? tab : 'info';
  const [confirmation, confirm] = useState<string>();
  const active = event.tournaments.filter((t) => t.status === 'activo');
  const dates = upcomingDates(event, limit + 1 + event.activeDates.length).filter(
    (d) => !event.activeDates.includes(d),
  );
  const state = eventStatus(event);
  const paused = state === 'paused';
  const end = confirmation === 'end';
  const removing = confirmation === 'delete';
  const confirmKey = removing ? 'remove' : end ? 'end' : 'cancelDate';
  const location = [event.venue, venueAddress(event, countryName(countryOf(event), i18n.language))]
    .filter(Boolean)
    .join(', ');
  const path = '/e/' + event.id;
  const managing = Boolean(onChange);
  const results = useMemo(() => eventStandings(event.tournaments), [event.tournaments]);
  const progress = useProgress(event);
  const openTab = (key: string) => {
    const search = new URLSearchParams(params);
    if (key === 'info') search.delete('tab');
    else search.set('tab', key);
    setParams(search, { replace: true, preventScrollReset: true });
  };
  const resume = onChange && (() => void onChange({ ...event, status: 'active' }));
  const shared = event.visibility !== 'private';
  const actions: MenuAction[] = !onChange
    ? []
    : [
        { label: t('app.events.edit'), icon: Pencil, disabled: busy, onSelect: onEdit },
        ...(shared
          ? [{ label: t('app.events.preview'), icon: ArrowUpRightFromSquare, to: path }]
          : []),
        ...(onReload
          ? [
              {
                label: t('app.public.refresh'),
                icon: RefreshCw,
                disabled: busy,
                onSelect: onReload,
              },
            ]
          : []),
        ...(state === 'active'
          ? [
              {
                label: t('app.events.pause'),
                icon: Pause,
                disabled: busy,
                onSelect: () => void onChange({ ...event, status: 'paused' }),
              },
            ]
          : []),
        ...(paused && resume
          ? [{ label: t('app.events.resume'), icon: Play, disabled: busy, onSelect: resume }]
          : []),
        ...(event.status !== 'ended'
          ? [
              {
                label: t('app.events.end'),
                icon: Flag,
                danger: true,
                disabled: busy,
                onSelect: () => confirm('end'),
              },
            ]
          : onDelete
            ? [
                {
                  label: t('app.events.remove'),
                  icon: Trash2,
                  danger: true,
                  disabled: busy,
                  onSelect: () => confirm('delete'),
                },
              ]
            : []),
      ];
  // La semana empieza el lunes, como en el formulario.
  const weekOrder = [...event.weekdays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const weekdayNames = weekOrder.map((d) =>
    new Date(Date.UTC(2023, 0, d + 1)).toLocaleDateString(i18n.language, {
      weekday: 'long',
      timeZone: 'UTC',
    }),
  );
  const days = new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(weekdayNames);
  const frequency = t('app.eventFields.' + event.frequency);
  const cancelButton = (date: string) =>
    onChange && (
      <Button
        variant="outline"
        disabled={busy}
        className={secondary}
        aria-label={t('app.events.cancelDate') + ' · ' + format(date)}
        onClick={() => confirm(date)}
      >
        {t('app.events.cancelDate')}
      </Button>
    );
  // Una jornada de hoy sin empezar todavía se puede cancelar.
  const pending = active.filter((edition) => !hasStarted(edition));
  const calendar = [...pending.map((edition) => edition.eventDate!), ...dates.slice(0, limit)];
  return (
    <>
      <div className="event-top">
        <EventHero
          event={event}
          back={back}
          status={
            <>
              <EventState state={state} />
              {managing && <span>{t('app.eventFields.' + event.visibility)}</span>}
            </>
          }
          actions={
            <>
              {shared && supabaseConfigured && (
                <ShareButton compact title={event.name} url={publicAppUrl(path)} />
              )}
              {actions.length > 0 ? (
                <ActionMenu label={t('app.events.options')} actions={actions} />
              ) : (
                onReload && (
                  <Button
                    variant="outline"
                    className={secondary + ' app-button--icon'}
                    aria-label={t('app.public.refresh')}
                    title={t('app.public.refresh')}
                    disabled={busy}
                    onClick={onReload}
                  >
                    <RefreshCw size={16} aria-hidden />
                  </Button>
                )
              )}
            </>
          }
        />
        <EventMoment
          event={event}
          results={results}
          managing={managing}
          busy={busy}
          format={format}
          onResume={resume}
          onStandings={() => openTab('standings')}
        />
      </div>
      <SeasonPath
        event={event}
        results={results}
        managing={managing}
        format={format}
        progress={progress}
      />

      <TabList
        id={panelId}
        label={event.name}
        value={view}
        onChange={openTab}
        tabs={[
          { key: 'info', label: t('app.events.info'), icon: Info },
          { key: 'standings', label: t('app.events.ranking'), icon: Trophy },
          { key: 'history', label: t('app.events.past'), icon: History },
        ]}
      />
      <div
        className="events-section"
        id={panelId}
        role="tabpanel"
        aria-labelledby={panelId + '-' + view}
      >
        {view === 'info' ? (
          <>
            <section className="app-panel events-section">
              <h2>{t('app.events.about')}</h2>
              {event.information && <p className="whitespace-pre-wrap">{event.information}</p>}
              <TournamentRuleTags tournament={event} />
              <div className="events-details">
                <div className="events-fact">
                  <span className="venue-card__icon" aria-hidden="true">
                    <CalendarDays size={20} />
                  </span>
                  <div>
                    <h3>{t('app.events.when')}</h3>
                    <strong className="events-weekdays">
                      {(days || frequency) + ' · ' + event.startTime}
                    </strong>
                    {days && <span>{frequency}</span>}
                    {event.timeZone !== Intl.DateTimeFormat().resolvedOptions().timeZone && (
                      <span>
                        {t('app.events.zone', { zone: event.timeZone.replaceAll('_', ' ') })}
                      </span>
                    )}
                    {event.endsOn && (
                      <span>{t('app.events.until', { date: format(event.endsOn) })}</span>
                    )}
                  </div>
                </div>
                <div className="events-fact">
                  <span className="venue-card__icon" aria-hidden="true">
                    <MapPin size={20} />
                  </span>
                  <div>
                    <h3>{t('app.events.where')}</h3>
                    <strong>{event.venue}</strong>
                    <span>{venueAddress(event, foreignCountry(event, i18n.language))}</span>
                    {(event.venuePublic !== false || event.venueId) && (
                      <VenueLinks
                        place={event}
                        description={location}
                        profile={
                          event.venuePublic && event.venueId ? '/s/' + event.venueId : undefined
                        }
                      />
                    )}
                  </div>
                </div>
              </div>
            </section>
            {(event.status !== 'ended' || calendar.length > 0) && (
              <section className="app-panel events-section">
                <h2>{t('app.events.calendar')}</h2>
                {calendar.length ? (
                  <ul>
                    {calendar.map((date) => (
                      <li className="events-row" key={date}>
                        <time dateTime={date}>
                          <strong>{format(date)}</strong> · {eventTime(event, date)}
                        </time>
                        {cancelButton(date)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>{t('app.events.noDates')}</p>
                )}
                {dates.length > limit && (
                  <Button
                    className={secondary}
                    variant="outline"
                    onClick={() => setLimit((n) => n + 6)}
                  >
                    {t('app.events.more')}
                  </Button>
                )}
              </section>
            )}
          </>
        ) : (
          <EventResults {...{ event, results, view, managing, format }} />
        )}
      </div>
      {confirmation && onChange && (
        <ConfirmModal
          title={t('app.events.' + confirmKey)}
          confirmLabel={t('app.events.' + confirmKey)}
          description={
            removing
              ? t('app.events.removeHelp', { name: event.name, count: event.tournaments.length })
              : end
                ? t('app.events.endHelp')
                : t('app.events.cancelHelp', { date: format(confirmation) })
          }
          destructive
          onClose={() => confirm(undefined)}
          onConfirm={() => {
            confirm(undefined);
            if (removing) void onDelete?.();
            else if (end) void onChange({ ...event, status: 'ended' });
            else void onChange(event, confirmation);
          }}
        />
      )}
    </>
  );
}
