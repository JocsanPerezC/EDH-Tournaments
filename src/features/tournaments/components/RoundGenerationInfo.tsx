import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { Modal } from '@/components/ui/modal';
import i18n from '@/i18n';

/** Explica cómo se arman las mesas al generar una ronda. */
export function RoundGenerationInfo({ onClose }: { onClose: () => void }) {
  return (
    <Modal
      title={i18n.t('app.tournament.roundGenerationInfo.title')}
      description={i18n.t('app.tournament.roundGenerationInfo.description')}
      onClose={onClose}
    >
      <ul className="space-y-3 text-sm leading-6 text-muted-foreground">
        <li>{i18n.t('app.tournament.roundGenerationInfo.activePlayers')}</li>
        <li>{i18n.t('app.tournament.roundGenerationInfo.tableSizes')}</li>
        <li>{i18n.t('app.tournament.roundGenerationInfo.pairings')}</li>
        <li>{i18n.t('app.tournament.roundGenerationInfo.reorganize')}</li>
      </ul>
      <div className="mt-5 flex justify-end">
        <Button className={primary} onClick={onClose}>
          {i18n.t('app.tournament.roundGenerationInfo.close')}
        </Button>
      </div>
    </Modal>
  );
}
