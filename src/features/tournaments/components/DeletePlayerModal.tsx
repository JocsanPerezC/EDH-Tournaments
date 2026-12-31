import { ConfirmModal } from '@/components/feedback/ConfirmModal';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { Modal } from '@/components/ui/modal';
import type { Player } from '@/domain/types';
import i18n from '@/i18n';

/**
 * Eliminar a un jugador. Quien ya está en una ronda no se puede borrar: se explica por qué y, si
 * sigue activo, se ofrece retirarlo.
 */
export function DeletePlayerModal({
  player,
  inRound,
  freeTables,
  onClose,
  onDelete,
  onRetire,
}: {
  player: Player;
  inRound: boolean;
  freeTables?: boolean;
  onClose(): void;
  onDelete(): void;
  onRetire(): void;
}) {
  const { name } = player;
  const texts = freeTables ? 'freeTables' : 'tournament';
  if (!inRound)
    return (
      <ConfirmModal
        title={i18n.t('app.tournament.deletePlayer')}
        description={i18n.t('app.tournament.deletePlayerDescription', { name })}
        confirmLabel={i18n.t('app.common.delete')}
        destructive
        onClose={onClose}
        onConfirm={onDelete}
      />
    );
  const title = i18n.t('app.tournament.cannotDeleteTitle', { name });
  if (player.active)
    return (
      <ConfirmModal
        title={title}
        description={i18n.t(`app.${texts}.cannotDeleteRetire`, { name })}
        confirmLabel={i18n.t('app.tournament.retire')}
        onClose={onClose}
        onConfirm={onRetire}
      />
    );
  return (
    <Modal
      title={title}
      description={i18n.t(`app.${texts}.cannotDeleteWithdrawn`)}
      onClose={onClose}
    >
      <div className="flex justify-end">
        <Button type="button" className={primary} onClick={onClose}>
          {i18n.t('app.common.close')}
        </Button>
      </div>
    </Modal>
  );
}
