import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { attendance } from '@/domain/attendance';
import { finishedAt } from '@/domain/tournamentDates';
import type { Tournament } from '@/domain/types';

const RECENT_DATES = 12;

/** Cuántas personas jugaron cada torneo finalizado, del más reciente al más antiguo. */
export function OrganizerAttendance({ tournaments }: { tournaments: Tournament[] }) {
  const { t, i18n } = useTranslation();
  const { dates, average, players, returning } = attendance(tournaments);
  const decimal = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 });
  const largest = Math.max(1, ...dates.map((date) => date.players));
  const dayOf = (tournament: Tournament) =>
    new Intl.DateTimeFormat(i18n.language, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      // La fecha de una jornada no tiene hora: en otra zona se vería el día anterior.
      timeZone: tournament.eventDate ? 'UTC' : undefined,
    }).format(new Date(tournament.eventDate ?? finishedAt(tournament)));
  return (
    <section className="player-history" aria-labelledby="organizer-attendance-title">
      <h2 id="organizer-attendance-title">{t('app.organizerStatistics.attendance')}</h2>
      {dates.length === 0 ? (
        <p className="organizer-statistics__empty">
          {t('app.organizerStatistics.attendanceEmpty')}
        </p>
      ) : (
        <>
          <p className="organizer-statistics__help">
            {t('app.organizerStatistics.attendanceAverage', { value: decimal.format(average) })}{' '}
            {dates.length > 1 &&
              t('app.organizerStatistics.returning', { count: returning, total: players })}
            {dates.length > RECENT_DATES &&
              ` ${t('app.organizerStatistics.recentDates', { count: RECENT_DATES })}`}
          </p>
          <ol className="organizer-attendance">
            {dates
              .slice(-RECENT_DATES)
              .reverse()
              .map(({ tournament, players: count, newcomers }) => (
                <li key={tournament.id}>
                  <Link to={`/tournaments/${tournament.id}`}>
                    <span className="organizer-attendance__name">
                      <strong>{tournament.name}</strong>
                      <small>{dayOf(tournament)}</small>
                    </span>
                    <span className="organizer-attendance__track" aria-hidden="true">
                      <span style={{ width: `${(count / largest) * 100}%` }} />
                    </span>
                    <span className="organizer-attendance__value">
                      <strong>{t('app.organizerStatistics.playersUnit', { count })}</strong>
                      <small>
                        {newcomers === undefined
                          ? t('app.organizerStatistics.firstDate')
                          : t('app.organizerStatistics.newcomers', { count: newcomers })}
                      </small>
                    </span>
                  </Link>
                </li>
              ))}
          </ol>
        </>
      )}
    </section>
  );
}
