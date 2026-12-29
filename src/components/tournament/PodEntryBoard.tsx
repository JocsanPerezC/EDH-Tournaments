import { Crown } from 'lucide-react';
import { winnerFieldId } from '@/components/tournament/podFields';
import { SeatCard, TableSeats } from '@/components/tournament/TableSeats';
import type { PodEntryDraft } from '@/domain/podEntry';
import type { Player } from '@/domain/types';
import i18n from '@/i18n';

/**
 * La mesa por llenar: tocar una carta es lo mismo que tocar su nombre en la lista de abajo, que
 * lleva los campos de verdad. Por eso los lectores de pantalla solo ven la lista. Nadie cambia de
 * asiento mientras se anota, para que corregir sea tocar en el mismo lugar.
 */
export function PodEntryBoard({
  podId,
  playerIds,
  names,
  players = {},
  entries,
  detailed,
  severalWinners,
}: {
  podId: string;
  playerIds: string[];
  names: Record<string, string>;
  players?: Record<string, Player>;
  entries: Record<string, PodEntryDraft>;
  /** Cada quien elige su resultado en la lista: las cartas solo lo muestran. */
  detailed: boolean;
  severalWinners: boolean;
}) {
  const outcomes = playerIds.map((playerId) => entries[playerId]?.outcome);
  const drawn = outcomes.every((outcome) => outcome === 'draw');
  return (
    <div aria-hidden="true">
      <TableSeats
        className="pod-board pod-board--entry"
        seats={playerIds.map((playerId, index) => {
          const seat = (
            <>
              <SeatCard name={names[playerId]} player={players[playerId]} decorative />
              <span className="table-board__name">
                <span>{names[playerId]}</span>
              </span>
            </>
          );
          return {
            id: playerId,
            outcome: outcomes[index],
            content: detailed ? (
              <span className="pod-board__seat">{seat}</span>
            ) : (
              <label className="pod-board__seat" htmlFor={winnerFieldId(podId, playerId)}>
                {seat}
              </label>
            ),
          };
        })}
      >
        {outcomes.includes('win') ? (
          <Crown className="pod-board__crown" />
        ) : drawn ? (
          <strong>{i18n.t('app.common.draw')}</strong>
        ) : (
          !detailed && (
            <span>
              {i18n.t(`app.tournament.board.${severalWinners ? 'tapWinners' : 'tapWinner'}`)}
            </span>
          )
        )}
      </TableSeats>
    </div>
  );
}
