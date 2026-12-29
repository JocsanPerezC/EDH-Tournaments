import { useTranslation } from 'react-i18next';
import { PublicTournamentLink } from '@/components/tournament/PublicTournamentLink';
import { EditionNumber } from '@/components/tournament/EditionNumber';
import type { eventStandings } from '@/domain/eventStandings';
import type { EventDetail } from '@/domain/events';
import { supabaseConfigured } from '@/lib/supabase/client';

/** Fechas pasadas en la página pública del evento, de la más reciente a la primera. */
export function EventHistory({
  event,
  results: { played, winners },
  format,
}: {
  event: EventDetail;
  results: ReturnType<typeof eventStandings>;
  format: (date: string) => string;
}) {
  const { t, i18n } = useTranslation();
  const names = new Intl.ListFormat(i18n.language, { type: 'conjunction' });
  const history = [
    ...event.exceptions,
    ...played.map((tournament) => ({
      date: tournament.eventDate!,
      tournament,
      players: tournament.players.length,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <section className="app-panel events-section">
      <h2>{t('app.events.history')}</h2>
      {!history.length && <p>{t('app.events.noHistory')}</p>}
      <ul>
        {history.map((entry) => {
          const tournament = 'tournament' in entry ? entry.tournament : undefined;
          const champions = tournament
            ? winners.get(tournament.id)?.map((player) => player.name)
            : undefined;
          return (
            <li key={entry.date} className="events-row">
              <div>
                <EditionNumber number={tournament?.eventNumber} total={event.target} />
                {tournament && <h3>{tournament.name}</h3>}
                <strong>{format(entry.date)}</strong>
                <p>
                  {'status' in entry && t('app.events.' + entry.status) + ' · '}
                  {t('app.events.players', { count: entry.players })}
                </p>
                {champions?.length ? (
                  <span>{t('app.events.winner', { name: names.format(champions) })}</span>
                ) : null}
              </div>
              {tournament && supabaseConfigured && tournament.isPublic && (
                <PublicTournamentLink className="events-link" to={'/t/' + tournament.publicSlug}>
                  {t('app.events.details')}
                </PublicTournamentLink>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
