import type { ComponentProps } from 'react';
import { PairFaces } from '@/components/tournament/PairFaces';
import { playerNames } from '@/components/tournament/playerNames';
import type { Player } from '@/domain/types';
import i18n from '@/i18n';

/** La pareja que sobra en una ronda: no juega y recibe lo que vale una victoria. */
export function RestingPair({
  players,
  className = '',
  ...rest
}: { players: Player[] } & ComponentProps<'div'>) {
  if (!players.length) return null;
  return (
    <div className={`resting-pair ${className}`} {...rest}>
      <PairFaces players={players} className="player-slip__avatar" />
      <p>
        <strong>{i18n.t('app.pairs.resting', { names: playerNames(players) })}</strong>
        {i18n.t('app.pairs.restingPoints')}
      </p>
    </div>
  );
}
