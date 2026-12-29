import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StandingsHelp } from '@/components/tournament/StandingsHelp';
import { StandingsInfo } from '@/components/tournament/StandingsInfo';
import { StandingsTable } from '@/components/tournament/StandingsTable';
import { PointsByDate } from '@/features/events/components/PointsByDate';
import type { eventStandings } from '@/domain/eventStandings';
import { organizerStatistics } from '@/domain/organizerStatistics';
import type { EventDetail } from '@/domain/events';

/** Clasificación acumulada del evento: puntos por fecha, tabla general y comandantes. */
export function EventResults({
  event,
  results,
  format,
}: {
  event: EventDetail;
  results: ReturnType<typeof eventStandings>;
  format: (date: string) => string;
}) {
  const { t } = useTranslation();
  const { played, rows, tracksKills, tracksFirstBlood } = results;
  const { commanders } = useMemo(() => organizerStatistics(played), [played]);
  return (
    <>
      {rows.length > 0 && (
        <section className="app-panel events-section">
          <h2>{t('app.events.pointsByDate')}</h2>
          <p>{t('app.events.scoring')}</p>
          <PointsByDate results={results} target={event.target} format={format} />
        </section>
      )}
      <section className="app-panel events-section">
        <h2>
          {t('app.events.standings')}
          <StandingsInfo rules={results} />
        </h2>
        {rows.length ? (
          <StandingsTable
            rows={rows}
            tracksKills={tracksKills}
            tracksFirstBlood={tracksFirstBlood}
            tieBreakers={results.tieBreakers}
          />
        ) : (
          <p>{t('app.events.noResults')}</p>
        )}
      </section>
      {rows.length > 0 && <StandingsHelp />}
      {commanders.length > 0 && (
        <section className="app-panel events-section">
          <h2>{t('app.events.commanders')}</h2>
          <ul>
            {commanders.map((c) => (
              <li key={c.name} className="events-row">
                <strong>{c.name}</strong>
                <span>{t('app.events.players', { count: c.registrations })}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
