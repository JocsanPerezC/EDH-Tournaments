import { useState } from 'react';
import {
  ExternalLink,
  GalleryHorizontalEnd,
  Info,
  List,
  Projector,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { ActionMenu, type MenuAction } from '@/components/ui/ActionMenu';
import type { Tournament } from '@/domain/types';
import { RoundGenerationInfo } from '@/features/tournaments/components/RoundGenerationInfo';
import type { PairsMode } from '@/domain/pairs';
import i18n from '@/i18n';
import { openAppTab } from '@/lib/appTab';
import { setTableCardsSetting, useTableCards } from '@/lib/appearance/tableCards';

/** «⋯» de la ronda abierta; sin rondas, solo explica cómo se generan. La acción principal es `RoundAction`. */
export function RoundMenu({
  round,
  publicSlug,
  pairs,
  canReopen,
  onReopen,
  onDelete,
}: {
  round?: Tournament['rounds'][number];
  publicSlug: string;
  pairs?: PairsMode;
  canReopen: boolean;
  onReopen: () => void;
  /** Solo la última ronda de un torneo activo se puede eliminar. */
  onDelete?: () => void;
}) {
  const cards = useTableCards();
  const [explaining, setExplaining] = useState(false);
  const actions: MenuAction[] = [];
  if (round)
    actions.push(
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
    );
  actions.push({
    label: i18n.t('app.tournament.roundGenerationInfo.button'),
    icon: Info,
    onSelect: () => setExplaining(true),
  });
  if (canReopen)
    actions.push({
      label: i18n.t('app.tournament.reopenRound'),
      icon: RotateCcw,
      onSelect: onReopen,
    });
  if (round && onDelete)
    actions.push({
      label: i18n.t('app.tournament.deleteRoundNumber', { number: round.number }),
      icon: Trash2,
      danger: true,
      onSelect: onDelete,
    });
  return (
    <>
      <ActionMenu
        label={
          round
            ? i18n.t('app.tournament.roundOptions', { number: round.number })
            : i18n.t('app.common.optionsFor', { name: i18n.t('app.shell.rounds') })
        }
        actions={actions}
      />
      {explaining && <RoundGenerationInfo pairs={pairs} onClose={() => setExplaining(false)} />}
    </>
  );
}
