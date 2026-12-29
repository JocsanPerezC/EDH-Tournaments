import type { CSSProperties, ReactNode } from 'react';
import { Flame, Leaf, Skull } from 'lucide-react';
import { CardArt } from '@/components/decks/CardArt';
import { Avatar } from '@/components/ui/Avatar';
import { CODE_LENGTH } from '@/features/player/joinCode';

export type JoinPlayer = { nickname: string; avatarUrl?: string };

/** Mesa de Commander con una silla libre: quien se une camina hacia ella mientras escribe. */
function JoinTable({
  player,
  steps,
  seated,
  card,
}: {
  player?: JoinPlayer;
  steps: number;
  seated: boolean;
  card?: string;
}) {
  return (
    <div
      className={`join-table${seated ? ' is-seated' : ''}`}
      style={{ '--join-progress': seated ? 1 : (steps / CODE_LENGTH) * 0.78 } as CSSProperties}
      aria-hidden="true"
    >
      <div className="join-table__path">
        {Array.from({ length: CODE_LENGTH }, (_, index) => (
          <i key={index} className={index < steps ? 'is-done' : undefined} />
        ))}
      </div>
      <div className="join-table__felt">
        {[undefined, undefined, undefined, card].map((image, seat) => (
          <span key={seat}>
            <CardArt key={image} image={image} eager />
          </span>
        ))}
      </div>
      <span className="join-table__seat is-north">
        <Flame />
      </span>
      <span className="join-table__seat is-east">
        <Skull />
      </span>
      <span className="join-table__seat is-south">
        <Leaf />
      </span>
      <span className="join-table__seat is-free" />
      <Avatar
        name={player?.nickname ?? '?'}
        src={player?.avatarUrl}
        className="join-table__seat join-table__player"
      />
    </div>
  );
}

/** Entrada de torneo: la mesa, lo que toca hacer y, tras el corte, un talón opcional. */
export function JoinTicket({
  title,
  description,
  player,
  steps = 0,
  seated = false,
  card,
  stub,
  children,
}: {
  title: string;
  description?: string;
  player?: JoinPlayer;
  /** Caracteres del código ya escritos. */
  steps?: number;
  /** Ya quedó inscrito: ocupa la silla. */
  seated?: boolean;
  /** Arte del comandante con el que se sienta; sin él, su carta va boca abajo. */
  card?: string;
  stub?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={`join-ticket${stub ? ' has-stub' : ''}`}>
      <div className="join-ticket__main">
        <JoinTable player={player} steps={steps} seated={seated} card={card} />
        <div className="join-ticket__body">
          <h1>{title}</h1>
          {description && <p>{description}</p>}
          {children}
        </div>
      </div>
      {stub && <div className="join-ticket__stub">{stub}</div>}
    </section>
  );
}
