import { Pencil, Trash2 } from 'lucide-react';
import { PodBoard } from '@/components/tournament/PodBoard';
import { RoundTimer } from '@/components/tournament/RoundTimer';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import type { Player, Round } from '@/domain/types';
import i18n from '@/i18n';

/** Una mesa libre mientras juega: su reloj, quiénes están y el botón para anotar el resultado. */
export function PlayingTable({
  round,
  names,
  players,
  onEnter,
  onCancel,
}: {
  round: Round;
  names: Record<string, string>;
  players: Record<string, Player>;
  onEnter: () => void;
  onCancel: () => void;
}) {
  const [pod] = round.pods;
  return (
    <div className="game-table" id={`pod-${pod.id}`}>
      <div className="game-table__head">
        <h4>{i18n.t('app.common.table', { number: pod.number })}</h4>
        <div className="game-table__tools">
          <RoundTimer round={round} compact label={i18n.t('app.tournament.tableTime')} />
          <ActionMenu
            label={i18n.t('app.tournament.tableOptions', { number: pod.number })}
            className="app-button app-button--icon app-button--quiet"
            actions={[
              {
                label: i18n.t('app.freeTables.cancel'),
                icon: Trash2,
                danger: true,
                onSelect: onCancel,
              },
            ]}
          />
        </div>
      </div>
      <PodBoard
        pod={pod}
        names={names}
        players={players}
        tracksKills={false}
        tracksFirstBlood={false}
        showWinMethod={false}
        pending={i18n.t('app.public.playing')}
      />
      <Button className={`${primary} free-table__enter`} onClick={onEnter}>
        <Pencil size={16} aria-hidden />
        {i18n.t('app.freeTables.enterResult')}
      </Button>
    </div>
  );
}
