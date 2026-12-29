import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { SeatCard, TableSeats } from '@/components/tournament/TableSeats';
import type { TableSeat } from '@/domain/statisticsRecords';

/**
 * La mesa de un récord, con el comandante de cada quien en su lugar: quien ganó, arriba y de pie;
 * el empate, a medias; quien perdió, con la carta girada.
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
    <TableSeats
      seats={ordered.map((seat) => ({
        id: seat.player.id,
        outcome: seat.outcome,
        content: (
          <>
            <SeatCard name={seat.player.name} player={seat.player} />
            <span className="table-board__name">
              <span title={seat.player.name}>{seat.player.name}</span>
              <strong>{detail(seat)}</strong>
              {seat.outcome && <span className="sr-only">{t(`app.common.${seat.outcome}`)}</span>}
            </span>
          </>
        ),
      }))}
    >
      {children}
    </TableSeats>
  );
}
