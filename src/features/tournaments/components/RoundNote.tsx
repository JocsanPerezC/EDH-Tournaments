import { Check, Smartphone } from 'lucide-react';
import type { Round } from '@/domain/types';
import type { PairsMode } from '@/domain/pairs';
import i18n from '@/i18n';

/** En una frase, qué falta en la ronda abierta. */
export function RoundNote({
  round,
  pairs,
  pendingCount,
  reportCount,
  last,
  justChanged,
}: {
  round?: Round;
  pairs?: PairsMode;
  /** Mesas sin resultado. */
  pendingCount: number;
  /** Mesas que enviaron su resultado y falta confirmarlo. */
  reportCount: number;
  /** Es la última ronda planeada. */
  last: boolean;
  /** Acaba de cambiar de estado: muestra la confirmación. */
  justChanged: boolean;
}) {
  const saved = round?.status === 'activa' && !pendingCount;
  const status = !round
    ? i18n.t('app.tournament.roundPath.empty')
    : round.status === 'borrador'
      ? i18n.t(
          pairs === 'fixed'
            ? 'app.pairs.draftHelp'
            : pairs
              ? 'app.pairs.changingInfo.draftHelp'
              : 'app.tournament.dragHelp',
        )
      : round.status === 'completada'
        ? last
          ? i18n.t('app.tournament.roundPath.allPlayed')
          : i18n.t('app.tournament.roundPath.finished', { number: round.number })
        : saved
          ? i18n.t('app.tournament.roundPath.saved')
          : i18n.t('app.tournament.roundPath.missing', { count: pendingCount });
  return (
    <div className="round-status">
      <p role="status">
        {(saved || justChanged) && (
          <Check
            className={justChanged ? 'round-status-feedback__check' : undefined}
            size={18}
            aria-hidden
          />
        )}
        <span>{status}</span>
        {reportCount > 0 && (
          <span className="round-progress round-progress--reports">
            <Smartphone size={15} aria-hidden />
            {i18n.t('app.tournament.tableReport.count', { count: reportCount })}
          </span>
        )}
      </p>
    </div>
  );
}
