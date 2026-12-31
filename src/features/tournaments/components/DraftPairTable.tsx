import { useEffect, useRef, useState, type DragEvent } from 'react';
import { ArrowRightLeft } from 'lucide-react';
import { joinNames } from '@/components/tournament/playerNames';
import { RestingPair } from '@/components/tournament/RestingPair';
import { SeatCard } from '@/components/tournament/TableSeats';
import type { Player, Pod, Round } from '@/domain/types';
import i18n from '@/i18n';
import { useTableCards } from '@/lib/appearance/tableCards';

/** Lo que comparten las mesas del borrador para cambiar parejas: tocándolas o arrastrándolas. */
export type PairSwap = {
  /** La primera persona de la pareja elegida. */
  moving?: string;
  dragged?: string;
  onSelect: (playerId: string | undefined) => void;
  onDrag: (playerId: string | undefined) => void;
  onSwap: (first: string, second: string) => void;
};

/** Las parejas de una ronda que se pueden cambiar con la de `pod`: las de otras mesas y la que descansa. */
function swapTargets(round: Round, pod: Pod): { side: string[]; table?: number }[] {
  return round.pods
    .filter((item) => item.id !== pod.id)
    .flatMap((item) =>
      item.playerIds.length === 2
        ? [{ side: item.playerIds }]
        : [item.playerIds.slice(0, 2), item.playerIds.slice(2)].map((side) => ({
            side,
            table: item.number,
          })),
    );
}

/** Al soltar encima otra pareja, se cambian de lugar. */
function useDropPair(first: string, together: string[], { dragged, onSwap }: PairSwap) {
  const [over, setOver] = useState(false);
  const accepts = dragged !== undefined && !together.includes(dragged);
  return {
    over: over && accepts,
    handlers: {
      onDragOver: (event: DragEvent) => {
        if (!accepts) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        setOver(true);
      },
      onDragLeave: () => setOver(false),
      onDrop: (event: DragEvent) => {
        event.preventDefault();
        setOver(false);
        if (accepts) onSwap(dragged, first);
      },
    },
  };
}

/** Una pareja de la mesa, en su banda: es un solo botón que mueve a las dos personas. */
function PairBand({
  pod,
  side,
  names,
  players,
  cards,
  swap,
  panelId,
}: {
  pod: Pod;
  side: string[];
  names: Record<string, string>;
  players: Record<string, Player>;
  cards: boolean;
  swap: PairSwap;
  panelId: string;
}) {
  const [first] = side;
  const name = joinNames(side.map((id) => names[id]));
  const moving = swap.moving === first;
  const { over, handlers } = useDropPair(first, pod.playerIds, swap);
  return (
    <button
      type="button"
      draggable
      className={`pair-band${moving ? ' is-moving' : ''}${over ? ' is-over' : ''}${
        swap.dragged === first ? ' is-dragging' : ''
      }`}
      aria-label={i18n.t('app.pairs.swap', { names: name })}
      aria-expanded={moving}
      aria-controls={moving ? panelId : undefined}
      onClick={() => swap.onSelect(moving ? undefined : first)}
      onDragStart={(event) => {
        event.dataTransfer.setData('text/plain', first);
        event.dataTransfer.effectAllowed = 'move';
        swap.onDrag(first);
      }}
      onDragEnd={() => swap.onDrag(undefined)}
      {...handlers}
    >
      {cards ? (
        side.map((id) => (
          <span key={id} className="pair-band__seat">
            <SeatCard name={names[id]} player={players[id]} decorative />
            <span className="table-board__name">
              <span>{names[id]}</span>
            </span>
          </span>
        ))
      ) : (
        <span>{name}</span>
      )}
      <span className="pair-band__move">
        <ArrowRightLeft aria-hidden />
      </span>
    </button>
  );
}

/** Mesa del borrador con parejas fijas: pareja contra pareja. */
export function DraftPairTable({
  pod,
  sides,
  round,
  names,
  players,
  swap,
}: {
  pod: Pod;
  sides: string[][];
  round: Round;
  names: Record<string, string>;
  players: Record<string, Player>;
  swap: PairSwap;
}) {
  const cards = useTableCards();
  const moving = sides.find(([first]) => first === swap.moving);
  const panelId = `draft-move-${pod.id}`;
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (moving) panel.current?.querySelector<HTMLElement>('button')?.focus();
  }, [moving]);
  const targets = moving ? swapTargets(round, pod) : [];
  const nameOf = (side: string[]) => joinNames(side.map((id) => names[id]));
  return (
    <div className="game-table">
      <h4>{i18n.t('app.common.table', { number: pod.number })}</h4>
      <div className={`pair-table${cards ? '' : ' pair-table--list'}`}>
        {sides.map((side, index) => [
          index > 0 && (
            <span key="against" className="pair-table__against">
              {i18n.t('app.pairs.against')}
            </span>
          ),
          <PairBand
            key={side[0]}
            pod={pod}
            side={side}
            names={names}
            players={players}
            cards={cards}
            swap={swap}
            panelId={panelId}
          />,
        ])}
      </div>
      {moving && (
        <div
          ref={panel}
          id={panelId}
          role="group"
          aria-label={i18n.t('app.pairs.swap', { names: nameOf(moving) })}
          className="draft-move"
          onKeyDown={(event) => {
            if (event.key === 'Escape') swap.onSelect(undefined);
          }}
        >
          <p>{i18n.t(targets.length ? 'app.pairs.swapWith' : 'app.pairs.swapNone')}</p>
          {targets.length > 0 && (
            <div className="draft-move__targets">
              {targets.map(({ side, table }) => (
                <button type="button" key={side[0]} onClick={() => swap.onSwap(moving[0], side[0])}>
                  {i18n.t(table === undefined ? 'app.pairs.swapResting' : 'app.pairs.swapTable', {
                    names: nameOf(side),
                    number: table,
                  })}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            className="draft-move__cancel"
            onClick={() => swap.onSelect(undefined)}
          >
            {i18n.t('app.tournament.cancelMove')}
          </button>
        </div>
      )}
    </div>
  );
}

/** En el borrador, soltar una pareja sobre la que descansa las cambia. */
export function DraftRestingPair({ players, swap }: { players: Player[]; swap: PairSwap }) {
  const { over, handlers } = useDropPair(
    players[0].id,
    players.map((player) => player.id),
    swap,
  );
  return <RestingPair players={players} className={over ? 'is-over' : ''} {...handlers} />;
}
