import { useEffect, useState } from 'react';
import { ChevronRight, Crown, History } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Notice } from '@/components/feedback/Notice';
import { PlayerRecordSkeleton } from '@/components/feedback/Skeleton';
import { ListToolbar, NoMatches } from '@/components/ui/ListToolbar';
import { useListFilters } from '@/components/ui/useListFilters';
import { listEvents } from '@/data/eventRepository';
import type { EventSeries } from '@/domain/events';
import { organizerHistory, type HostedEntry } from '@/domain/organizerHistory';
import type { Tournament } from '@/domain/types';
import { HistorySection } from '@/features/player/components/PlayerHistory';
import { useTournaments } from '@/state/TournamentContext';

/** Historial de quien organiza: sus torneos y eventos terminados. */
export function OrganizerHistory({ tournaments }: { tournaments: Tournament[] }) {
  const { t } = useTranslation();
  const { ready, remoteError } = useTournaments();
  const [events, setEvents] = useState<EventSeries[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!ready) return;
    let live = true;
    void listEvents(tournaments).then(
      (items) => live && setEvents(items),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
    // Los torneos solo cuentan en el modo demo, donde ya están al llegar.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  if (!ready || (!events && !failed))
    return <PlayerRecordSkeleton label={t('app.common.loading')} />;
  return (
    <>
      {/* Sin eventos, los torneos se muestran igual. */}
      {(remoteError || failed) && (
        <div className="mb-4">
          <Notice error>{remoteError || t('app.events.failed')}</Notice>
        </div>
      )}
      <HostedHistory entries={organizerHistory(tournaments, events ?? [])} />
    </>
  );
}

const formatKey = (format: string) => format.trim().toLocaleLowerCase();

/** Las listas, con buscador y filtros; exportadas también para el muestrario. */
export function HostedHistory({ entries }: { entries: HostedEntry[] }) {
  const { t } = useTranslation();
  const formats = [
    ...new Map(entries.map(({ format }) => [formatKey(format), format.trim()])),
  ].sort((a, b) => a[1].localeCompare(b[1]));
  const mixed = new Set(entries.map((entry) => entry.kind)).size > 1;
  const list = useListFilters(
    entries,
    // También se busca por quien ganó.
    ({ name, format, champions }) => [name, format, ...champions.map((p) => p.name)].join(' '),
    [
      // El tipo y el formato solo aparecen si hay de dónde elegir.
      ...(mixed
        ? [
            {
              name: 'tipo',
              label: t('app.playerHistory.filters.kind'),
              options: [
                { value: '', label: t('app.playerHistory.filters.allKinds') },
                { value: 'torneos', label: t('app.playerHistory.tournaments') },
                { value: 'eventos', label: t('app.playerHistory.events') },
              ],
              matches: (entry: HostedEntry, value: string) => entry.kind === value,
            },
          ]
        : []),
      ...(formats.length > 1
        ? [
            {
              name: 'formato',
              label: t('app.dashboard.filters.format'),
              options: [
                { value: '', label: t('app.dashboard.filters.allFormats') },
                ...formats.map(([value, label]) => ({ value, label })),
              ],
              matches: (entry: HostedEntry, value: string) => formatKey(entry.format) === value,
            },
          ]
        : []),
    ],
  );
  if (!entries.length)
    return (
      <div className="app-empty-state">
        <span aria-hidden="true">
          <History />
        </span>
        <p>{t('app.organizerHistory.empty')}</p>
      </div>
    );
  const rows = (kind: HostedEntry['kind']) =>
    list.visible
      .filter((entry) => entry.kind === kind)
      .map((entry) => (
        <li key={entry.id}>
          <HostedRow entry={entry} />
        </li>
      ));
  return (
    <>
      <ListToolbar
        list={list}
        searchLabel={t('app.organizerHistory.search')}
        totalLabel={t('app.playerHistory.total', { count: entries.length })}
      />
      {!list.visible.length && (
        <NoMatches list={list}>{t('app.playerHistory.noMatches')}</NoMatches>
      )}
      <div className="player-history-lists">
        <HistorySection title={t('app.playerHistory.events')}>{rows('eventos')}</HistorySection>
        <HistorySection title={t('app.playerHistory.tournaments')}>
          {rows('torneos')}
        </HistorySection>
      </div>
    </>
  );
}

/** Una fila: cuánta gente jugó, qué fue y quién ganó. Abre su clasificación. */
function HostedRow({ entry }: { entry: HostedEntry }) {
  const { t, i18n } = useTranslation();
  const date = new Intl.DateTimeFormat(i18n.language, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    // Un día sin hora se escribe tal cual, sin correrse por la zona horaria.
    timeZone: entry.finishedAt.length === 10 ? 'UTC' : undefined,
  });
  const names = new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(
    entry.champions.map((player) => player.name),
  );
  return (
    <Link
      to={
        entry.kind === 'eventos'
          ? `/eventos/${entry.id}/clasificacion`
          : `/tournaments/${entry.id}/standings`
      }
      className="player-history__row is-hosted"
    >
      <span className="player-history__position">
        <strong>{entry.players}</strong>
        <small>{t('app.organizerHistory.players', { count: entry.players })}</small>
      </span>
      <span className="player-history__name">
        <strong>{entry.name}</strong>
        <small>
          {entry.format}
          {entry.dates !== undefined &&
            ` · ${t('app.organizerHistory.dates', { count: entry.dates })}`}
          {` · ${date.format(new Date(entry.finishedAt))}`}
        </small>
      </span>
      {names && (
        <span className="player-history__champion">
          <Crown size={17} aria-hidden="true" />
          <span>
            <small>{t('app.organizerHistory.champion', { count: entry.champions.length })}</small>
            <strong>{names}</strong>
          </span>
        </span>
      )}
      <ChevronRight aria-hidden="true" className="player-history__arrow" />
    </Link>
  );
}
