import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarDays, Swords, Trophy } from 'lucide-react';
import { StandingsHelp } from '@/components/tournament/StandingsHelp';
import { StandingsInfo } from '@/components/tournament/StandingsInfo';
import { StandingsTable } from '@/components/tournament/StandingsTable';
import { TabList } from '@/components/ui/TabList';
import { PointsByDate } from '@/features/events/components/PointsByDate';
import type { eventStandings } from '@/domain/eventStandings';
import { organizerStatistics } from '@/domain/organizerStatistics';
import type { EventDetail } from '@/domain/events';

/** Clasificación acumulada del evento, una tabla a la vez: general, por fecha o comandantes. */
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
  const id = useId();
  const [view, setView] = useState<'general' | 'dates' | 'commanders'>('general');
  const { played, rows, tracksKills, tracksFirstBlood } = results;
  const { commanders } = useMemo(() => organizerStatistics(played), [played]);

  if (!rows.length)
    return (
      <section className="app-panel events-section">
        <h2 className="sr-only">{t('app.events.standings')}</h2>
        <p>{t('app.events.noResults')}</p>
      </section>
    );

  const tabs = [
    { key: 'general' as const, label: t('app.events.byTotal'), icon: Trophy },
    { key: 'dates' as const, label: t('app.events.byDate'), icon: CalendarDays },
    { key: 'commanders' as const, label: t('app.events.byCommander'), icon: Swords },
  ];
  return (
    <>
      <div className="tab-switch">
        <TabList
          id={id}
          label={t('app.events.ranking')}
          value={view}
          onChange={setView}
          tabs={commanders.length ? tabs : tabs.slice(0, 2)}
        />
      </div>
      <div id={id} role="tabpanel" aria-labelledby={`${id}-${view}`} className="events-section">
        {view === 'general' && (
          <>
            <section className="app-panel events-section">
              <h2 className="sr-only">{t('app.events.standings')}</h2>
              <StandingsTable
                rows={rows}
                tracksKills={tracksKills}
                tracksFirstBlood={tracksFirstBlood}
                tieBreakers={results.tieBreakers}
              />
              <StandingsInfo rules={results} />
            </section>
            <StandingsHelp />
          </>
        )}
        {view === 'dates' && (
          <section className="app-panel events-section">
            <h2 className="sr-only">{t('app.events.pointsByDate')}</h2>
            <PointsByDate results={results} target={event.target} format={format} />
            <p>{t('app.events.scoring')}</p>
          </section>
        )}
        {view === 'commanders' && (
          <section className="app-panel events-section">
            <h2 className="sr-only">{t('app.events.commanders')}</h2>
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
      </div>
    </>
  );
}
