import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CardArt } from '@/components/decks/CardArt';
import { playerCommander } from '@/domain/commanders';
import type { TableSeat } from '@/domain/statisticsRecords';

/**
 * Una mesa vista desde arriba, con el comandante de cada quien en su lugar: quien ganó, arriba y
 * de pie; el empate, a medias; quien perdió, con la carta girada.
 */
export function TableBoard({
  seats,
  detail,
  children,
}: {
  seats: TableSeat[];
  /** Lo que se cuenta de cada asiento (puntos o kills). */
  detail: (seat: TableSeat) => string;
  /** Lo que va en el centro de la mesa. */
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const ordered = [
    ...seats.filter((seat) => seat.outcome === 'win'),
    ...seats.filter((seat) => seat.outcome !== 'win'),
  ];
  return (
    <div className="table-board">
      <ol>
        {ordered.map((seat, index) => {
          const angle = (index / ordered.length) * 2 * Math.PI;
          const commander = playerCommander(seat.player);
          return (
            <li
              key={seat.player.id}
              className={seat.outcome && `is-${seat.outcome}`}
              style={
                {
                  '--x': Math.sin(angle).toFixed(3),
                  '--y': Math.cos(angle).toFixed(3),
                } as CSSProperties
              }
            >
              <span className="table-board__card">
                <CardArt image={commander?.image} alt={commander?.name} owner={seat.player.name} />
              </span>
              <span className="table-board__name">
                <span title={seat.player.name}>{seat.player.name}</span>
                <strong>{detail(seat)}</strong>
                {seat.outcome && <span className="sr-only">{t(`app.common.${seat.outcome}`)}</span>}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="table-board__center">{children}</div>
    </div>
  );
}
