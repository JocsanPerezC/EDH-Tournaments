import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Avatar } from '@/components/ui/Avatar';
import { pointsGrid, type eventStandings } from '@/domain/eventStandings';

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
  const { dates, rows } = pointsGrid(results, target);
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
            {dates.map(({ number, tournament }) => {
              const date = tournament?.eventDate;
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
          {rows.map(({ player, total, cells }) => (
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
              {cells.map((cell, index) => (
                <td key={dates[index].number} className={cell?.won ? 'is-winner' : undefined}>
                  {cell && (
                    <Fragment>
                      <span>{cell.value}</span>
                      {cell.won && <span className="sr-only"> · {t('app.events.wonDate')}</span>}
                    </Fragment>
                  )}
                  {cell === null && (
                    <Fragment>
                      <span aria-hidden="true">–</span>
                      <span className="sr-only">{t('app.events.absent')}</span>
                    </Fragment>
                  )}
                </td>
              ))}
              <td>{total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
