import type { CSSProperties, ReactNode } from 'react';
import { CardArt } from '@/components/decks/CardArt';
import { Avatar } from '@/components/ui/Avatar';
import { playerCommander } from '@/domain/commanders';
import type { Player, ResultOutcome } from '@/domain/types';

export interface SeatSpot {
  id: string;
  /** Cómo le fue: decide si su carta va de pie, a medias o girada. */
  outcome?: ResultOutcome;
  className?: string;
  content: ReactNode;
}

type Side = 'top' | 'end' | 'bottom';

/** Los lugares de la mesa en el orden de los turnos: dos arriba, la punta (con cinco) y los de abajo. */
const SIDES: Record<number, Side[]> = {
  2: ['top', 'bottom'],
  3: ['top', 'top', 'bottom'],
  5: ['top', 'top', 'end', 'bottom', 'bottom'],
};
const FOUR: Side[] = ['top', 'top', 'bottom', 'bottom'];

/** Una mesa rectangular vista desde arriba: se juega de a dos por lado y el quinto va en la punta. */
export function TableSeats({
  seats,
  className = '',
  children,
}: {
  seats: SeatSpot[];
  className?: string;
  /** Lo que va en el centro de la mesa. */
  children?: ReactNode;
}) {
  const sides = SIDES[seats.length] ?? FOUR;
  return (
    <div className={`table-board ${className}`} data-seats={seats.length}>
      <ol>
        {seats.map((seat, index) => {
          const side = sides[index] ?? 'bottom';
          return (
            <li
              key={seat.id}
              className={[`is-${side}`, seat.outcome && `is-${seat.outcome}`, seat.className]
                .filter(Boolean)
                .join(' ')}
              style={{ '--turn': index } as CSSProperties}
            >
              {seat.content}
            </li>
          );
        })}
      </ol>
      {children && <div className="table-board__center">{children}</div>}
    </div>
  );
}

/** La carta de quien se sienta: su comandante, o el reverso con su foto o su inicial encima. */
export function SeatCard({
  name,
  player,
  decorative,
  children,
}: {
  name: string;
  player?: Player;
  /** Dentro de un botón: el comandante no se suma al nombre del botón. */
  decorative?: boolean;
  /** Una marca sobre la carta. */
  children?: ReactNode;
}) {
  const commander = playerCommander(player);
  return (
    <span className="table-board__card" title={commander?.name}>
      <CardArt image={commander?.image} alt={decorative ? '' : commander?.name} />
      {(player?.avatarUrl || !commander?.image) && (
        <Avatar name={name} src={player?.avatarUrl} className="table-board__chip" />
      )}
      {children}
    </span>
  );
}
