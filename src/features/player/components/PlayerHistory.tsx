import { useId, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, History } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CardArt } from '@/components/decks/CardArt';
import { PublicTournamentLink } from '@/components/tournament/PublicTournamentLink';
import type { PlayerTournamentResult } from '@/data/playerRepository';
import { deckCommander } from '@/domain/commanders';
import type { PlayerEvent } from '@/domain/eventStandings';
import { Button } from '@/components/ui/button';
import { ListToolbar, NoMatches } from '@/components/ui/ListToolbar';
import { useHistoryFilters } from '@/features/player/useHistoryFilters';

/** Historial de un jugador, con buscador y filtros: sus eventos y sus torneos. */
export function PlayerHistoryLists({
  history,
  events,
}: {
  history: PlayerTournamentResult[];
  events: PlayerEvent[];
}) {
  const { t } = useTranslation();
  const shown = useHistoryFilters(history, events);
  if (!history.length && !events.length)
    return (
      <div className="app-empty-state">
        <span aria-hidden="true">
          <History />
        </span>
        <p>{t('app.playerHistory.empty')}</p>
        <Button asChild className="app-button app-button--primary">
          <Link to="/unirse">{t('app.playerDashboard.join')}</Link>
        </Button>
      </div>
    );
  return (
    <>
      <ListToolbar
        list={shown.list}
        searchLabel={t('app.dashboard.filters.search')}
        totalLabel={t('app.playerHistory.total', { count: history.length + events.length })}
      />
      {!shown.list.visible.length && (
        <NoMatches list={shown.list}>{t('app.playerHistory.noMatches')}</NoMatches>
      )}
      <div className="player-history-lists">
        <EventHistory title={t('app.playerHistory.events')} events={shown.events} />
        <TournamentHistory title={t('app.playerHistory.tournaments')} history={shown.history} />
      </div>
    </>
  );
}

/** Torneos jugados: la carta con la que se jugó cada uno, puesto, récord y puntos. También en el perfil público. */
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
  const commanders = history.map((entry) => deckCommander(entry.deck));
  return (
    <HistorySection title={title}>
      {history.map((entry, index) => (
        <li key={entry.id}>
          <HistoryRow
            to={`/t/${entry.publicSlug}`}
            name={entry.name}
            position={entry.roundsPlayed ? entry.position : undefined}
            playerCount={entry.playerCount}
            podium={entry.isFinal}
            live={!entry.isFinal && t('app.playerStatistics.provisional')}
            result={entry}
            card={<CardArt image={commanders[index]?.image} />}
            detail={commanders[index]?.name}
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

/** Una lista del historial con su título; sin filas no sale. */
export function HistorySection({ title, children }: { title: string; children: ReactNode[] }) {
  const id = useId();
  if (!children.length) return null;
  return (
    <section className="player-history" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <ol>{children}</ol>
    </section>
  );
}

/** Fila de un torneo o de un evento: puesto (sobre su carta, si tiene), nombre, récord y puntos. */
function HistoryRow({
  to,
  name,
  position,
  playerCount,
  podium,
  live,
  result,
  card,
  detail,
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
  /** La carta de ese torneo; un evento junta varios y no lleva. */
  card?: ReactNode;
  /** Una línea más bajo el nombre: el comandante. */
  detail?: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const place = (
    <span
      className={`player-history__position${podium && position && position <= 3 ? ` is-podium-${position}` : ''}`}
    >
      <strong>{position ? `#${position}` : '—'}</strong>
      <small>{t('app.playerStatistics.positionOf', { count: playerCount })}</small>
    </span>
  );
  return (
    <PublicTournamentLink
      to={to}
      className={`player-history__row${podium && position === 1 ? ' is-first' : ''}`}
    >
      {card ? (
        <span className="player-history__card">
          {card}
          {place}
        </span>
      ) : (
        place
      )}
      <span className="player-history__name">
        <strong>{name}</strong>
        <small>
          {children}
          {live && <em className="player-history__live">{live}</em>}
        </small>
        {detail && <small className="player-history__commander">{detail}</small>}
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
    </PublicTournamentLink>
  );
}
