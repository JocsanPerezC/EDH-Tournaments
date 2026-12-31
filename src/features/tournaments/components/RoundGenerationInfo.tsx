import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { Modal } from '@/components/ui/modal';
import type { PairsMode } from '@/domain/pairs';
import i18n from '@/i18n';

/** Explica cómo se arman las mesas al generar una ronda. */
export function RoundGenerationInfo({
  pairs,
  onClose,
}: {
  pairs?: PairsMode;
  onClose: () => void;
}) {
  const steps = pairs
    ? (['active', 'pairings', 'bye', 'reorganize'] as const).map((step) =>
        i18n.t(`app.pairs.${pairs === 'fixed' ? 'info' : 'changingInfo'}.${step}`),
      )
    : (['activePlayers', 'tableSizes', 'pairings', 'reorganize'] as const).map((step) =>
        i18n.t(`app.tournament.roundGenerationInfo.${step}`),
      );
  return (
    <Modal
      title={i18n.t('app.tournament.roundGenerationInfo.title')}
      description={i18n.t(
        !pairs
          ? 'app.tournament.roundGenerationInfo.description'
          : pairs === 'fixed'
            ? 'app.pairs.info.description'
            : 'app.pairs.changingInfo.description',
      )}
      onClose={onClose}
    >
      <ul className="space-y-3 text-sm leading-6 text-muted-foreground">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ul>
      <div className="mt-5 flex justify-end">
        <Button className={primary} onClick={onClose}>
          {i18n.t('app.tournament.roundGenerationInfo.close')}
        </Button>
      </div>
    </Modal>
  );
}
