import { Check, ExternalLink, Play, RotateCcw, Square, Trash2 } from 'lucide-react';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { RoundTimer } from '@/components/tournament/RoundTimer';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import type { Tournament } from '@/domain/types';
import i18n from '@/i18n';

/** Encabezado de la ronda abierta: estado, tiempo, avance y acciones. */
export function RoundSheetHead({
  round,
  publicSlug,
  pendingCount,
  finished,
  canReopen,
  justChanged,
  onStart,
  onComplete,
  onReopen,
  onDelete,
}: {
  round: Tournament['rounds'][number];
  publicSlug: string;
  /** Mesas sin resultado. */
  pendingCount: number;
  finished: boolean;
  canReopen: boolean;
  /** Acaba de cambiar de estado: muestra la confirmación. */
  justChanged: boolean;
  onStart: () => void;
  onComplete: () => void;
  onReopen: () => void;
  /** Solo la última ronda de un torneo activo se puede eliminar. */
  onDelete?: () => void;
}) {
  return (
    <div className="round-sheet__head">
      <div className="round-sheet__title">
        <h3 className="font-bold">
          {i18n.t('app.common.round', { number: round.number })}{' '}
          <span className="ml-2">
            <Badge>{round.status}</Badge>
          </span>
        </h3>
        <RoundTimer round={round} />
        {round.status === 'activa' && (
          <span
            className={`round-progress${pendingCount ? '' : ' is-complete'}`}
            aria-label={i18n.t('app.tournament.progressLabel', {
              done: round.pods.length - pendingCount,
              total: round.pods.length,
            })}
          >
            {!pendingCount && <Check size={14} aria-hidden />}
            {i18n.t('app.tournament.progress', {
              done: round.pods.length - pendingCount,
              total: round.pods.length,
            })}
          </span>
        )}
      </div>
      <div className="round-sheet__actions">
        {round.status === 'borrador' && !finished && (
          <Button className={`${primary} inline-flex items-center gap-2`} onClick={onStart}>
            <Play size={16} fill="currentColor" aria-hidden />
            {i18n.t('app.tournament.startRound')}
          </Button>
        )}
        {round.status === 'activa' && !finished && (
          <Button className={`${primary} inline-flex items-center gap-2`} onClick={onComplete}>
            <Square size={15} fill="currentColor" aria-hidden />
            {i18n.t('app.tournament.endRound')}
          </Button>
        )}
        {justChanged && <Check className="round-status-feedback__check" size={18} aria-hidden />}
        <ActionMenu
          label={i18n.t('app.tournament.roundOptions', { number: round.number })}
          className="app-button app-button--icon app-button--quiet"
          actions={[
            {
              label: i18n.t('app.tournament.openPublicView'),
              icon: ExternalLink,
              onSelect: () =>
                window.open(`/t/${publicSlug}?round=${round.id}`, '_blank', 'noopener'),
            },
            ...(canReopen
              ? [
                  {
                    label: i18n.t('app.tournament.reopenRound'),
                    icon: RotateCcw,
                    onSelect: onReopen,
                  },
                ]
              : []),
            ...(onDelete
              ? [
                  {
                    label: i18n.t('app.tournament.deleteRoundNumber', { number: round.number }),
                    icon: Trash2,
                    danger: true,
                    onSelect: onDelete,
                  },
                ]
              : []),
          ]}
        />
      </div>
    </div>
  );
}
