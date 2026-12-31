import { useState } from 'react';
import { Crown } from 'lucide-react';
import { PodPairEntry } from '@/components/tournament/PodPairEntry';
import { PodPlayerEntry } from '@/components/tournament/PodPlayerEntry';
import { SeatCard, TableSeats } from '@/components/tournament/TableSeats';
import type { PodEntryDraft, PodEntryErrors } from '@/domain/podEntry';
import type { Player, Pod } from '@/domain/types';
import i18n from '@/i18n';
import { useTableCards } from '@/lib/appearance/tableCards';

/**
 * Los jugadores de una mesa por llenar, cada uno con sus campos una sola vez: en su puesto de la
 * mesa o, sin «Mesas con cartas», en una lista. Nadie cambia de asiento mientras se anota, para que
 * corregir sea tocar en el mismo lugar.
 */
export function PodEntryRows({
  pod,
  names,
  players = {},
  entries,
  errors,
  killsMax,
  tracksKills,
  tracksFirstBlood,
  detailed,
  winnerCounts,
  sides,
  missingWinner,
  onWin,
  onChange,
}: {
  pod: Pod;
  names: Record<string, string>;
  players?: Record<string, Player>;
  entries: Record<string, PodEntryDraft>;
  errors: Record<string, PodEntryErrors>;
  killsMax: number;
  tracksKills: boolean;
  tracksFirstBlood: boolean;
  /** Cada jugador elige su resultado, en vez de «¿Quién ganó?». */
  detailed: boolean;
  /** Cuántas personas pueden ganar la mesa; con más de una se tocan varios nombres. */
  winnerCounts: number[];
  /** Parejas fijas: los dos lados de la mesa, cada uno con un solo resultado y sus puntos. */
  sides?: string[][];
  missingWinner: boolean;
  onWin: (playerId: string) => void;
  onChange: (playerId: string, patch: Partial<PodEntryDraft>) => void;
}) {
  const [firstBlood, setFirstBlood] = useState(
    () => pod.results?.find((result) => result.firstBlood)?.playerId,
  );
  const cards = useTableCards();
  const severalWinners = Math.max(...winnerCounts) > 1;
  const question = i18n.t(
    sides
      ? 'app.pairs.tapWinner'
      : detailed
        ? 'app.common.outcome'
        : !severalWinners
          ? 'app.tournament.quickWinner'
          : winnerCounts.length > 1
            ? 'app.tournament.quickSide'
            : 'app.tournament.quickPair',
  );
  const entry = (playerId: string) => (
    <PodPlayerEntry
      key={playerId}
      podId={pod.id}
      playerId={playerId}
      name={names[playerId]}
      card={cards && <SeatCard name={names[playerId]} player={players[playerId]} decorative />}
      entry={entries[playerId]}
      errors={errors[playerId] ?? {}}
      killsMax={killsMax}
      tracksKills={tracksKills}
      tracksFirstBlood={tracksFirstBlood}
      firstBlood={firstBlood === playerId}
      onFirstBlood={(on) => {
        setFirstBlood(on ? playerId : undefined);
        onChange(playerId, {}); // La mesa queda con cambios sin guardar.
      }}
      detailed={detailed}
      severalWinners={severalWinners}
      missingWinner={missingWinner}
      onWin={() => onWin(playerId)}
      onChange={(patch) => onChange(playerId, patch)}
    />
  );
  const pairEntry = (side: string[]) => (
    <PodPairEntry
      key={side[0]}
      podId={pod.id}
      side={side}
      names={names}
      players={players}
      cards={cards}
      entries={entries}
      errors={errors}
      killsMax={killsMax}
      tracksKills={tracksKills}
      tracksFirstBlood={tracksFirstBlood}
      firstBlood={firstBlood}
      onFirstBlood={(playerId) => {
        setFirstBlood(playerId);
        onChange(side[0], {});
      }}
      missingWinner={missingWinner}
      onWin={() => onWin(side[0])}
      onPoints={(points) => side.forEach((playerId) => onChange(playerId, { points }))}
      onKills={(playerId, kills) => onChange(playerId, { kills })}
    />
  );
  const outcomes = pod.playerIds.map((playerId) => entries[playerId]?.outcome);
  return (
    <>
      {missingWinner && (
        <p id={`pod-${pod.id}-winner-error`} className="app-field-error" role="alert">
          {i18n.t(
            sides
              ? 'app.pairs.winnerRequired'
              : severalWinners
                ? 'app.tournament.entryErrors.winnersRequired'
                : 'app.tournament.entryErrors.winnerRequired',
          )}
        </p>
      )}
      <div className="pod-rows" role="group" aria-label={question}>
        {cards ? (
          <TableSeats
            className={`pod-board pod-board--entry${sides ? ' pod-board--pairs' : ''}`}
            seats={
              sides
                ? sides.map((side) => ({
                    id: side[0],
                    outcome: entries[side[0]]?.outcome,
                    content: pairEntry(side),
                  }))
                : pod.playerIds.map((playerId, index) => ({
                    id: playerId,
                    outcome: outcomes[index],
                    content: entry(playerId),
                  }))
            }
          >
            {outcomes.includes('win') ? (
              <Crown className="pod-board__crown" aria-hidden />
            ) : outcomes.every((outcome) => outcome === 'draw') ? (
              <strong>{i18n.t('app.common.draw')}</strong>
            ) : (
              <span aria-hidden>
                {detailed || sides
                  ? question
                  : i18n.t(`app.tournament.board.${severalWinners ? 'tapWinners' : 'tapWinner'}`)}
              </span>
            )}
          </TableSeats>
        ) : (
          <>
            <strong className="pod-rows__question" aria-hidden>
              {question}
            </strong>
            {sides ? sides.map(pairEntry) : pod.playerIds.map(entry)}
          </>
        )}
      </div>
    </>
  );
}
