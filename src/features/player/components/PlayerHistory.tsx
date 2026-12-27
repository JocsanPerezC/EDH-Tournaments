import { useId, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { PlayerTournamentResult } from '@/data/playerRepository';
import type { PlayerEvent } from '@/domain/eventStandings';

/** Torneos jugados, con puesto, récord y puntos. También en el perfil público. */
export function TournamentHistory({
  title,
  history,
}: {
  title: string;
  history: PlayerTournamentResult[];
}) {
  const { t, i18n } = useTranslation();
  const date = new Intl.DateTimeFormat(i18n.language, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return (
    <HistorySection title={title}>
      {history.map((entry) => (
        <li key={entry.id}>
          <HistoryRow
            to={`/t/${entry.publicSlug}`}
            name={entry.name}
            position={entry.roundsPlayed ? entry.position : undefined}
            playerCount={entry.playerCount}
            podium={entry.isFinal}
            live={!entry.isFinal && t('app.playerStatistics.provisional')}
            result={entry}
          >
            {entry.format} · {date.format(new Date(entry.createdAt))}
          </HistoryRow>
        </li>
      ))}
    </HistorySection>
  );
}

/** Eventos en los que participa la cuenta, con su puesto en la clasificación y sus fechas. */
export function EventHistory({ title, events }: { title: string; events: PlayerEvent[] }) {
  const { t } = useTranslation();
  return (
    <HistorySection title={title}>
      {events.map(({ standing, ...event }) => (
        <li key={event.id}>
          <HistoryRow
            to={`/e/${event.id}?tab=standings`}
            name={event.name}
            position={standing.rank}
            playerCount={event.playerCount}
            podium={event.ended}
            live={!event.ended && t('app.events.active')}
            result={standing}
          >
            {t('app.playerHistory.eventDates', {
              attended: event.attended.length,
              count: event.dates,
            })}
            {/* Con asistencia completa, la lista no agrega nada. */}
            {event.attended.length < event.dates &&
              ` · ${event.attended.map((number) => t('app.events.dateShort', { number })).join(', ')}`}
          </HistoryRow>
        </li>
      ))}
    </HistorySection>
  );
}

function HistorySection({ title, children }: { title: string; children: ReactNode[] }) {
  const id = useId();
  if (!children.length) return null;
  return (
    <section className="player-history" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <ol>{children}</ol>
    </section>
  );
}

/** Fila de un torneo o de un evento: puesto, nombre, récord y puntos. */
function HistoryRow({
  to,
  name,
  position,
  playerCount,
  podium,
  live,
  result,
  children,
}: {
  to: string;
  name: string;
  /** Sin valor si todavía no jugó. */
  position?: number;
  playerCount: number;
  /** El puesto es definitivo: del primero al tercero se destaca. */
  podium: boolean;
  /** Etiqueta mientras sigue en juego. */
  live: string | false;
  result: { wins: number; draws: number; losses: number; points: number };
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Link to={to} className="player-history__row">
      <span
        className={`player-history__position${podium && position && position <= 3 ? ` is-podium-${position}` : ''}`}
      >
        <strong>{position ? `#${position}` : '—'}</strong>
        <small>{t('app.playerStatistics.positionOf', { count: playerCount })}</small>
      </span>
      <span className="player-history__name">
        <strong>{name}</strong>
        <small>
          {children}
          {live && <em className="player-history__live">{live}</em>}
        </small>
      </span>
      <span className="player-history__record" aria-label={t('app.common.outcome')}>
        <span className="is-win">
          {result.wins}
          {t('app.playerStatistics.outcome.win')}
        </span>
        <span className="is-draw">
          {result.draws}
          {t('app.playerStatistics.outcome.draw')}
        </span>
        <span className="is-loss">
          {result.losses}
          {t('app.playerStatistics.outcome.loss')}
        </span>
      </span>
      <span className="player-history__points">
        <strong>{result.points}</strong>
        <small>{t('app.common.points')}</small>
      </span>
      <ChevronRight aria-hidden="true" className="player-history__arrow" />
    </Link>
  );
}
