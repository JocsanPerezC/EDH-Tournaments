import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { Modal } from '@/components/ui/modal';
import i18n from '@/i18n';

/** Explica cómo se arman las mesas al generar una ronda. */
export function RoundGenerationInfo({
  fixedPairs,
  onClose,
}: {
  fixedPairs?: boolean;
  onClose: () => void;
}) {
  const steps = fixedPairs
    ? (['active', 'pairings', 'bye', 'reorganize'] as const).map((step) =>
        i18n.t(`app.pairs.info.${step}`),
      )
    : (['activePlayers', 'tableSizes', 'pairings', 'reorganize'] as const).map((step) =>
        i18n.t(`app.tournament.roundGenerationInfo.${step}`),
      );
  return (
    <Modal
      title={i18n.t('app.tournament.roundGenerationInfo.title')}
      description={i18n.t(
        fixedPairs
          ? 'app.pairs.info.description'
          : 'app.tournament.roundGenerationInfo.description',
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
