import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { EditionNumber } from '@/components/tournament/EditionNumber';
import { StandingsTable } from '@/components/tournament/StandingsTable';
import type { eventStandings } from '@/domain/eventStandings';
import { organizerStatistics } from '@/domain/organizerStatistics';
import type { EventDetail } from '@/domain/events';
import { supabaseConfigured } from '@/lib/supabase/client';

export function EventResults({
  event,
  results,
  view,
  managing,
  format,
}: {
  event: EventDetail;
  results: ReturnType<typeof eventStandings>;
  view: 'standings' | 'history';
  managing: boolean;
  format: (date: string) => string;
}) {
  const { t, i18n } = useTranslation();
  const { played, attendance, rows, winners, tracksKills, tracksFirstBlood } = results;
  const { commanders } = useMemo(() => organizerStatistics(played), [played]);
  const percent = new Intl.NumberFormat(i18n.language, { style: 'percent' });
  const names = new Intl.ListFormat(i18n.language, { type: 'conjunction' });
  const history = [
    ...event.exceptions,
    ...played.map((tournament) => ({
      date: tournament.eventDate!,
      tournament,
      players: tournament.players.length,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  if (view === 'history')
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
                {tournament && (managing || (supabaseConfigured && tournament.isPublic)) && (
                  <Link
                    className="events-link"
                    to={
                      managing
                        ? '/tournaments/' + tournament.id + '/standings'
                        : '/t/' + tournament.publicSlug
                    }
                  >
                    {t('app.events.details')}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    );
  return (
    <>
      <section className="app-panel events-section">
        <h2>{t('app.events.standings')}</h2>
        {rows.length ? (
          <>
            <p>{t('app.events.scoring')}</p>
            <StandingsTable
              rows={rows}
              tracksKills={tracksKills}
              tracksFirstBlood={tracksFirstBlood}
            />
          </>
        ) : (
          <p>{t('app.events.noResults')}</p>
        )}
      </section>
      {rows.length > 0 && (
        <section className="app-panel events-section">
          <h2>{t('app.events.statistics')}</h2>
          <ul>
            {rows.map(({ player }) => {
              const stats = attendance.get(player.id)!;
              return (
                <li className="events-row events-row--stat" key={player.id}>
                  <strong>{player.name}</strong>
                  <span>
                    {t('app.events.attendance', {
                      ...stats,
                      total: played.length,
                      percent: percent.format(stats.played / played.length),
                    })}
                  </span>
                </li>
              );
            })}
          </ul>
          {commanders.length > 0 && (
            <>
              <h3 className="font-bold">{t('app.events.commanders')}</h3>
              <ul>
                {commanders.map((c) => (
                  <li key={c.name} className="events-row">
                    <strong>{c.name}</strong>
                    <span>{t('app.events.players', { count: c.registrations })}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </>
  );
}
