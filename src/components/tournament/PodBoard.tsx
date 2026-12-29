import type { ReactNode } from 'react';
import { Droplets, Skull } from 'lucide-react';
import { outcomeLabel } from '@/components/tournament/outcomeLabel';
import { SeatCard, TableSeats } from '@/components/tournament/TableSeats';
import { PodSummary } from '@/components/tournament/PodSummary';
import { WinMethodTag } from '@/components/tournament/WinMethodField';
import type { Player, Pod, Result } from '@/domain/types';
import i18n from '@/i18n';
import { useTableCards } from '@/lib/appearance/tableCards';

/** Ganaron unos y perdieron los demás, o empataron todos: las cartas ya lo dicen. */
const isPlain = (results: Result[]) =>
  results.every((item) => item.outcome === 'draw') ||
  (results.some((item) => item.outcome === 'win') &&
    results.every((item) => item.outcome === 'win' || item.outcome === 'loss'));

/**
 * Una mesa con lo que se sabe de ella: quién juega, quién ganó y los datos de cada quien. Si la
 * persona prefiere no ver las cartas, es una lista.
 */
export function PodBoard({
  pod,
  names,
  players = {},
  tracksKills,
  tracksFirstBlood,
  showWinMethod,
  renderName,
  mark,
  pending,
  alwaysCards,
}: {
  pod: Pod;
  names: Record<string, string>;
  /** Los participantes por id, para su comandante y su foto. */
  players?: Record<string, Player>;
  tracksKills: boolean;
  tracksFirstBlood: boolean;
  showWinMethod: boolean;
  /** El nombre de cada asiento, si es más que texto (por ejemplo, abre su ficha). */
  renderName?: (playerId: string) => ReactNode;
  /** Asientos que se resaltan (el propio o el que se buscó). */
  mark?: string[];
  /** Qué decir en el centro mientras no hay resultado. */
  pending?: string;
  /** La pantalla grande no tiene versión en lista. */
  alwaysCards?: boolean;
}) {
  const cards = useTableCards();
  const results = pod.results ?? [];
  const resultOf = (playerId: string) => results.find((item) => item.playerId === playerId);
  const winners = pod.playerIds.filter((playerId) => resultOf(playerId)?.outcome === 'win');
  const complete = pod.playerIds.every(resultOf);
  const plain = complete && isPlain(results);
  const winMethod = showWinMethod
    ? results.find((item) => item.outcome === 'win' && item.winMethod)?.winMethod
    : undefined;
  if (!cards && !alwaysCards)
    return (
      <PodSummary
        pod={pod}
        names={names}
        tracksKills={tracksKills}
        tracksFirstBlood={tracksFirstBlood}
        showWinMethod={showWinMethod}
        renderName={renderName}
        mark={mark}
        pending={pending}
      />
    );
  return (
    <TableSeats
      className={`pod-board${results.length && !plain ? ' pod-board--mixed' : ''}`}
      seats={pod.playerIds.map((playerId) => {
        const result = resultOf(playerId);
        return {
          id: playerId,
          outcome: result?.outcome,
          className: mark?.includes(playerId) ? 'is-marked' : undefined,
          content: (
            <>
              <SeatCard name={names[playerId]} player={players[playerId]} />
              <span className="table-board__name">
                <span title={names[playerId]}>{renderName?.(playerId) ?? names[playerId]}</span>
                {result && (
                  <strong className="pod-board__stats">
                    <span className={plain ? 'sr-only' : 'pod-board__outcome'}>
                      {outcomeLabel(result.outcome)}
                    </span>
                    <span>{i18n.t('app.common.pointsShort', { count: result.points })}</span>
                    {tracksKills && (
                      <span>
                        <span className="sr-only">{i18n.t('app.common.kills')}</span>
                        {result.kills}
                        <Skull aria-hidden />
                      </span>
                    )}
                    {tracksFirstBlood && result.firstBlood && (
                      <Droplets
                        role="img"
                        className="pod-board__first-blood"
                        aria-label={i18n.t('app.common.firstBlood')}
                      >
                        <title>{i18n.t('app.common.firstBlood')}</title>
                      </Droplets>
                    )}
                  </strong>
                )}
              </span>
            </>
          ),
        };
      })}
    >
      {winners.length > 0 ? (
        <>
          <strong>
            {i18n.t('app.tournament.board.won', {
              count: winners.length,
              names: new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(
                winners.map((playerId) => names[playerId]),
              ),
            })}
          </strong>
          {winMethod && <WinMethodTag method={winMethod} />}
        </>
      ) : plain ? (
        <strong>{i18n.t('app.common.draw')}</strong>
      ) : complete ? null : (
        <span>{pending ?? i18n.t('app.common.noResults')}</span>
      )}
    </TableSeats>
  );
}
