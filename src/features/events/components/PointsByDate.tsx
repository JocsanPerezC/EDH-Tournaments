import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Avatar } from '@/components/ui/Avatar';
import type { eventStandings } from '@/domain/eventStandings';

/**
 * Los puntos de cada persona en cada fecha y su total. Con una meta de torneos salen también las
 * fechas que faltan, vacías. En celular el nombre y el total quedan fijos y las fechas se deslizan.
 */
export function PointsByDate({
  results,
  target,
  format,
}: {
  results: ReturnType<typeof eventStandings>;
  target: number | null;
  format: (date: string) => string;
}) {
  const { t } = useTranslation();
  const { rows, points, played, winners } = results;
  const numbered = new Map(
    played.map((tournament, index) => [tournament.eventNumber ?? index + 1, tournament]),
  );
  const last = Math.max(target ?? 0, ...numbered.keys());
  const dates = Array.from({ length: last }, (_, index) => index + 1).filter(
    (number) => target || numbered.has(number),
  );
  return (
    <div
      className="points-table"
      role="region"
      aria-label={t('app.events.pointsByDate')}
      tabIndex={0}
    >
      <table>
        <thead>
          <tr>
            <th scope="col">{t('app.common.name')}</th>
            {dates.map((number) => {
              const date = numbered.get(number)?.eventDate;
              const name =
                t('app.events.dateNumber', { number }) + (date ? ', ' + format(date) : '');
              return (
                <th scope="col" key={number} title={name}>
                  <span aria-hidden="true">{t('app.events.dateShort', { number })}</span>
                  <span className="sr-only">{name}</span>
                </th>
              );
            })}
            <th scope="col">{t('app.events.total')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ player, points: total }) => (
            <tr key={player.id}>
              <th scope="row">
                <span>
                  <Avatar
                    name={player.name}
                    src={player.avatarUrl}
                    className="standings-table__avatar"
                  />
                  <span>{player.name}</span>
                </span>
              </th>
              {dates.map((number) => {
                const tournament = numbered.get(number);
                const value = tournament && points.get(player.id)?.get(tournament.id);
                const won =
                  tournament &&
                  winners
                    .get(tournament.id)
                    ?.some((winner) => (winner.profileId || winner.id) === player.id);
                return (
                  <td key={number} className={won ? 'is-winner' : undefined}>
                    {value !== undefined ? (
                      <Fragment>
                        <span>{value}</span>
                        {won && <span className="sr-only"> · {t('app.events.wonDate')}</span>}
                      </Fragment>
                    ) : (
                      tournament && (
                        <>
                          <span aria-hidden="true">–</span>
                          <span className="sr-only">{t('app.events.absent')}</span>
                        </>
                      )
                    )}
                  </td>
                );
              })}
              <td>{total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
