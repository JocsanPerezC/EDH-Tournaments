import { useEffect, useRef, type ComponentProps } from 'react';
import { ArrowRightLeft } from 'lucide-react';
import { SeatCard, TableSeats } from '@/components/tournament/TableSeats';
import type { Player, Pod } from '@/domain/types';
import i18n from '@/i18n';
import { useTableCards } from '@/lib/appearance/tableCards';

/** Mesa del borrador: se reorganiza arrastrando o tocando a un jugador y eligiendo su mesa. */
export function DraftPodCard({
  pod,
  pods,
  names,
  players = {},
  draggedPlayer,
  movingPlayer,
  isDropTarget,
  onDragStart,
  onDragEnter,
  onDragEnd,
  onDrop,
  onSelect,
  onMove,
}: {
  pod: Pod;
  /** Todas las mesas de la ronda: las demás son los destinos posibles. */
  pods: Pod[];
  names: Record<string, string>;
  /** Los participantes por id: ponen el comandante y la foto de cada asiento. */
  players?: Record<string, Player>;
  draggedPlayer?: string;
  /** Jugador elegido para moverlo sin arrastrar (de cualquier mesa). */
  movingPlayer?: string;
  isDropTarget: boolean;
  onDragStart: (playerId: string) => void;
  onDragEnter: () => void;
  onDragEnd: () => void;
  onDrop: (playerId: string) => void;
  onSelect: (playerId: string | undefined) => void;
  onMove: (playerId: string, targetPodId: string) => void;
}) {
  const moving = movingPlayer && pod.playerIds.includes(movingPlayer) ? movingPlayer : undefined;
  const cards = useTableCards();
  const panelRef = useRef<HTMLDivElement>(null);
  const canLeave = pod.playerIds.length > 3;
  const panelId = `draft-move-${pod.id}`;

  useEffect(() => {
    if (moving) panelRef.current?.querySelector<HTMLElement>('button:not(:disabled)')?.focus();
  }, [moving]);

  /** Lo que hace cada persona del borrador, en la mesa o en la lista: se arrastra o se toca. */
  const seatButton = (playerId: string, className = ''): ComponentProps<'button'> => ({
    type: 'button',
    draggable: true,
    'aria-expanded': moving === playerId,
    'aria-controls': moving === playerId ? panelId : undefined,
    onClick: () => onSelect(moving === playerId ? undefined : playerId),
    onDragStart: (event) => {
      event.dataTransfer.setData('text/plain', playerId);
      event.dataTransfer.effectAllowed = 'move';
      onDragStart(playerId);
    },
    onDragEnd,
    className: `${className}${draggedPlayer === playerId ? ' is-dragging' : ''}${
      moving === playerId ? ' is-moving' : ''
    }`,
  });

  return (
    <div
      className={`game-table game-table--draft ${isDropTarget ? 'is-drop-target' : ''}`}
      onDragEnter={onDragEnter}
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
      }}
      onDrop={(event) => {
        event.preventDefault();
        const playerId = event.dataTransfer.getData('text/plain') || draggedPlayer;
        if (playerId) onDrop(playerId);
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <h4>
          {i18n.t('app.common.table', { number: pod.number })}{' '}
          <span>({pod.playerIds.length}/5)</span>
        </h4>
        {isDropTarget && (
          <span className="game-table__drop">{i18n.t('app.tournament.dropHere')}</span>
        )}
      </div>
      {cards ? (
        <TableSeats
          className="pod-board pod-board--draft"
          seats={pod.playerIds.map((playerId) => ({
            id: playerId,
            content: (
              <button {...seatButton(playerId, 'pod-board__seat')}>
                <SeatCard name={names[playerId]} player={players[playerId]} decorative>
                  <ArrowRightLeft className="pod-board__move" aria-hidden />
                </SeatCard>
                <span className="table-board__name">
                  <span>{names[playerId]}</span>
                </span>
              </button>
            ),
          }))}
        />
      ) : (
        <div className="game-table__draft-players">
          {pod.playerIds.map((playerId) => (
            <button key={playerId} {...seatButton(playerId)}>
              <span>{names[playerId]}</span>
              <ArrowRightLeft aria-hidden />
            </button>
          ))}
        </div>
      )}
      {moving && (
        <div
          ref={panelRef}
          id={panelId}
          role="group"
          aria-label={i18n.t('app.tournament.movePlayer', { player: names[moving] })}
          className="draft-move"
          onKeyDown={(event) => {
            if (event.key === 'Escape') onSelect(undefined);
          }}
        >
          {canLeave ? (
            <>
              <p>{i18n.t('app.tournament.moveTo')}</p>
              <div className="draft-move__targets">
                {pods
                  .filter((target) => target.id !== pod.id)
                  .map((target) => (
                    <button
                      type="button"
                      key={target.id}
                      disabled={target.playerIds.length >= 5}
                      onClick={() => onMove(moving, target.id)}
                    >
                      {i18n.t('app.tournament.moveToTable', {
                        number: target.number,
                        count: target.playerIds.length,
                      })}
                    </button>
                  ))}
              </div>
            </>
          ) : (
            <p>{i18n.t('app.tournament.moveMinimum')}</p>
          )}
          <button type="button" className="draft-move__cancel" onClick={() => onSelect(undefined)}>
            {i18n.t('app.tournament.cancelMove')}
          </button>
        </div>
      )}
    </div>
  );
}
