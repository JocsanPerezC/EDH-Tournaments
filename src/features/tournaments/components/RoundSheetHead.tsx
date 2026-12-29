import {
  Check,
  ExternalLink,
  GalleryHorizontalEnd,
  List,
  Projector,
  RotateCcw,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { RoundTimer } from '@/components/tournament/RoundTimer';
import { Badge } from '@/components/ui/Badge';
import type { Tournament } from '@/domain/types';
import i18n from '@/i18n';
import { openAppTab } from '@/lib/appTab';
import { setTableCardsSetting, useTableCards } from '@/lib/appearance/tableCards';

/** Encabezado de la ronda abierta: estado, tiempo, avance y menú. La acción principal es `RoundAction`. */
export function RoundSheetHead({
  round,
  publicSlug,
  pendingCount,
  reportCount,
  canReopen,
  justChanged,
  onReopen,
  onDelete,
}: {
  round: Tournament['rounds'][number];
  publicSlug: string;
  /** Mesas sin resultado. */
  pendingCount: number;
  /** Mesas que enviaron su resultado y falta confirmarlo. */
  reportCount: number;
  canReopen: boolean;
  /** Acaba de cambiar de estado: muestra la confirmación. */
  justChanged: boolean;
  onReopen: () => void;
  /** Solo la última ronda de un torneo activo se puede eliminar. */
  onDelete?: () => void;
}) {
  const cards = useTableCards();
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
        <span role="status">
          {reportCount > 0 && (
            <span className="round-progress round-progress--reports">
              <Smartphone size={15} aria-hidden />
              {i18n.t('app.tournament.tableReport.count', { count: reportCount })}
            </span>
          )}
        </span>
        {justChanged && <Check className="round-status-feedback__check" size={18} aria-hidden />}
      </div>
      <ActionMenu
        label={i18n.t('app.tournament.roundOptions', { number: round.number })}
        className="app-button app-button--secondary app-button--icon"
        actions={[
          {
            label: i18n.t('app.tournament.openPublicView'),
            icon: ExternalLink,
            onSelect: () => openAppTab(`/t/${publicSlug}?round=${round.id}`),
          },
          {
            label: i18n.t('app.public.screen'),
            icon: Projector,
            onSelect: () => openAppTab(`/t/${publicSlug}?view=screen`),
          },
          {
            label: i18n.t(cards ? 'app.tournament.viewAsList' : 'app.tournament.viewAsCards'),
            icon: cards ? List : GalleryHorizontalEnd,
            onSelect: () => setTableCardsSetting(!cards),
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
  );
}
