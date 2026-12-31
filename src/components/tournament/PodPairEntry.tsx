import { Circle, Crown, Droplets, Equal } from 'lucide-react';
import { joinNames } from '@/components/tournament/playerNames';
import { PodStepper } from '@/components/tournament/PodStepper';
import { SeatCard } from '@/components/tournament/TableSeats';
import type { PodEntryDraft, PodEntryErrors } from '@/domain/podEntry';
import type { Player } from '@/domain/types';
import i18n from '@/i18n';

/**
 * Una pareja al llenar la mesa: un toque la marca como ganadora y hay un solo contador de puntos,
 * que es de los dos. Las kills y la primera sangre, si el torneo las anota, son de cada quien.
 */
export function PodPairEntry({
  podId,
  side,
  names,
  players,
  cards,
  entries,
  errors,
  killsMax,
  tracksKills,
  tracksFirstBlood,
  firstBlood,
  onFirstBlood,
  missingWinner,
  onWin,
  onPoints,
  onKills,
}: {
  podId: string;
  /** Los ids de las dos personas. */
  side: string[];
  names: Record<string, string>;
  players: Record<string, Player>;
  /** Con «Mesas con cartas» encendido se ven sus dos cartas. */
  cards: boolean;
  entries: Record<string, PodEntryDraft>;
  errors: Record<string, PodEntryErrors>;
  killsMax: number;
  tracksKills: boolean;
  tracksFirstBlood: boolean;
  firstBlood?: string;
  onFirstBlood: (playerId: string | undefined) => void;
  missingWinner: boolean;
  onWin: () => void;
  onPoints: (value: string) => void;
  onKills: (playerId: string, value: string) => void;
}) {
  const [first] = side;
  const { outcome, points } = entries[first];
  const name = joinNames(side.map((id) => names[id]));
  const won = outcome === 'win';
  const Mark = won ? Crown : outcome === 'draw' ? Equal : Circle;
  const pointsError = errors[first]?.points && `pod-${podId}-${first}-points-error`;
  return (
    <div
      className={`pod-row pod-row--pair${cards ? ' pod-row--seat' : ''}${
        outcome ? ` pod-row--${outcome}` : ''
      }`}
    >
      <label className="pod-row__name">
        <input
          className="sr-only"
          aria-label={name}
          type="radio"
          name={`quick-${podId}`}
          checked={won}
          aria-invalid={missingWinner || undefined}
          aria-describedby={missingWinner ? `pod-${podId}-winner-error` : undefined}
          onChange={onWin}
          onClick={() => won && onWin()}
        />
        {cards ? (
          <span className="pod-row__cards">
            {side.map((id) => (
              <SeatCard key={id} name={names[id]} player={players[id]} decorative />
            ))}
          </span>
        ) : (
          <Mark aria-hidden size={18} />
        )}
        <span>{name}</span>
      </label>
      <div className="pod-row__numbers">
        <PodStepper
          kind="points"
          playerId={first}
          player={name}
          value={points}
          errorId={pointsError}
          onChange={onPoints}
        />
      </div>
      {(tracksKills || tracksFirstBlood) && (
        <div className="pod-row__members">
          {side.map((id) => (
            <div key={id}>
              <span>{names[id]}</span>
              {tracksFirstBlood && (
                <span className="pod-first-blood" title={i18n.t('app.common.firstBlood')}>
                  <input
                    type="radio"
                    name="firstBlood"
                    value={id}
                    checked={firstBlood === id}
                    onChange={() => onFirstBlood(id)}
                    onClick={() => firstBlood === id && onFirstBlood(undefined)}
                    aria-label={i18n.t('app.tournament.firstBloodFor', { player: names[id] })}
                  />
                  <Droplets aria-hidden />
                </span>
              )}
              {tracksKills && (
                <PodStepper
                  kind="kills"
                  playerId={id}
                  player={names[id]}
                  value={entries[id].kills}
                  max={killsMax}
                  errorId={errors[id]?.kills && `pod-${podId}-${id}-kills-error`}
                  onChange={(value) => onKills(id, value)}
                />
              )}
              {errors[id]?.kills && (
                <p id={`pod-${podId}-${id}-kills-error`} className="app-field-error">
                  {i18n.t('app.common.kills')}:{' '}
                  {i18n.t('app.tournament.entryErrors.killsInvalid', { max: killsMax })}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
      {pointsError && (
        <p id={pointsError} className="app-field-error">
          {i18n.t('app.common.points')}: {i18n.t('app.tournament.entryErrors.pointsInvalid')}
        </p>
      )}
    </div>
  );
}
