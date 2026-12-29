import type { ReactNode } from 'react';
import { Droplets } from 'lucide-react';
import { outcomeLabel } from '@/components/tournament/outcomeLabel';
import { WinMethodTag } from '@/components/tournament/WinMethodField';
import type { Pod } from '@/domain/types';
import i18n from '@/i18n';

/** Resultado guardado de una mesa, un jugador por línea. */
export function PodSummary({
  pod,
  names,
  tracksKills,
  tracksFirstBlood,
  showWinMethod,
  renderName,
  mark,
  pending,
}: {
  pod: Pod;
  names: Record<string, string>;
  tracksKills: boolean;
  tracksFirstBlood: boolean;
  showWinMethod: boolean;
  /** El nombre de cada fila, si es más que texto. */
  renderName?: (playerId: string) => ReactNode;
  /** Filas que se resaltan (la propia o la que se buscó). */
  mark?: string[];
  /** Qué decir mientras no hay resultado. */
  pending?: string;
}) {
  return (
    <ul className="pod-summary">
      {pod.playerIds.map((playerId) => {
        const saved = pod.results?.find((item) => item.playerId === playerId);
        return (
          <li
            key={playerId}
            className={`pod-summary__row${saved?.outcome ? ` pod-summary__row--${saved.outcome}` : ''}${
              mark?.includes(playerId) ? ' is-marked' : ''
            }`}
          >
            <span className="pod-summary__name">
              {renderName?.(playerId) ?? names[playerId]}
              {tracksFirstBlood && saved?.firstBlood && (
                <Droplets
                  className="pod-summary__first-blood"
                  aria-label={i18n.t('app.common.firstBlood')}
                />
              )}
              {showWinMethod && saved?.outcome === 'win' && saved.winMethod && (
                <WinMethodTag method={saved.winMethod} />
              )}
            </span>
            {saved ? (
              <>
                <span className="pod-summary__outcome">{outcomeLabel(saved.outcome)}</span>
                <span className="pod-summary__stat">
                  {i18n.t('app.common.points')} <strong>{saved.points}</strong>
                </span>
                {tracksKills && (
                  <span className="pod-summary__stat">
                    {i18n.t('app.common.kills')} <strong>{saved.kills}</strong>
                  </span>
                )}
              </>
            ) : (
              <span className="pod-summary__pending">
                {pending ?? i18n.t('app.common.noResults')}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
