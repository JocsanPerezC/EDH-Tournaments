import { useState } from 'react';
import { Droplets } from 'lucide-react';
import { PodEntryBoard } from '@/components/tournament/PodEntryBoard';
import { PodPlayerEntry } from '@/components/tournament/PodPlayerEntry';
import type { PodEntryDraft, PodEntryErrors } from '@/domain/podEntry';
import type { Player, Pod } from '@/domain/types';
import i18n from '@/i18n';
import { useTableCards } from '@/lib/appearance/tableCards';

/** Los jugadores de una mesa por llenar: encabezado con «¿Quién ganó?» y una fila por persona. La mesa de arriba marca a quien ganó igual que la lista. */
export function PodEntryRows({
  pod,
  names,
  players,
  entries,
  errors,
  killsMax,
  tracksKills,
  tracksFirstBlood,
  detailed,
  winnerCounts,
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
  missingWinner: boolean;
  onWin: (playerId: string) => void;
  onChange: (playerId: string, patch: Partial<PodEntryDraft>) => void;
}) {
  const [firstBlood, setFirstBlood] = useState(
    () => pod.results?.find((result) => result.firstBlood)?.playerId,
  );
  const cards = useTableCards();
  const severalWinners = Math.max(...winnerCounts) > 1;
  const question = !severalWinners
    ? 'app.tournament.quickWinner'
    : winnerCounts.length > 1
      ? 'app.tournament.quickSide'
      : 'app.tournament.quickPair';
  return (
    <>
      {cards && (
        <PodEntryBoard
          podId={pod.id}
          playerIds={pod.playerIds}
          names={names}
          players={players}
          entries={entries}
          detailed={detailed}
          severalWinners={severalWinners}
        />
      )}
      <div
        className={`pod-rows${tracksKills ? ' pod-rows--kills' : ''}${
          tracksFirstBlood ? ' pod-rows--first-blood' : ''
        }`}
        role="group"
        aria-labelledby={`pod-${pod.id}-question`}
      >
        <div className="pod-rows__head">
          <strong id={`pod-${pod.id}-question`}>
            {i18n.t(detailed ? 'app.common.outcome' : question)}
          </strong>
          <span aria-hidden>{i18n.t('app.common.points')}</span>
          {tracksKills && <span aria-hidden>{i18n.t('app.common.kills')}</span>}
          {tracksFirstBlood && <Droplets size={15} aria-label={i18n.t('app.common.firstBlood')} />}
        </div>
        {pod.playerIds.map((playerId) => (
          <PodPlayerEntry
            key={playerId}
            podId={pod.id}
            playerId={playerId}
            name={names[playerId]}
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
        ))}
      </div>
      {missingWinner && (
        <p id={`pod-${pod.id}-winner-error`} className="app-field-error" role="alert">
          {i18n.t(
            severalWinners
              ? 'app.tournament.entryErrors.winnersRequired'
              : 'app.tournament.entryErrors.winnerRequired',
          )}
        </p>
      )}
    </>
  );
}
