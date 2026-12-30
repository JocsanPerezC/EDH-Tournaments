import {
  ExternalLink,
  GalleryHorizontalEnd,
  Info,
  List,
  Projector,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { ActionMenu } from '@/components/ui/ActionMenu';
import type { Tournament } from '@/domain/types';
import i18n from '@/i18n';
import { openAppTab } from '@/lib/appTab';
import { setTableCardsSetting, useTableCards } from '@/lib/appearance/tableCards';

/** «⋯» de la ronda abierta. La acción principal es `RoundAction`. */
export function RoundMenu({
  round,
  publicSlug,
  canReopen,
  onReopen,
  onDelete,
  onInfo,
}: {
  round: Tournament['rounds'][number];
  publicSlug: string;
  canReopen: boolean;
  onReopen: () => void;
  /** Solo la última ronda de un torneo activo se puede eliminar. */
  onDelete?: () => void;
  /** Cómo se generan las rondas. */
  onInfo: () => void;
}) {
  const cards = useTableCards();
  return (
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
        {
          label: i18n.t('app.tournament.roundGenerationInfo.button'),
          icon: Info,
          onSelect: onInfo,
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
  );
}
