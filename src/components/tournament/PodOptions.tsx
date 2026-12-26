import { Crown, ListChecks, Timer } from 'lucide-react';
import { ActionMenu } from '@/components/ui/ActionMenu';
import i18n from '@/i18n';

/** Menú «⋯» de la mesa: lo que casi nunca hace falta al anotar un resultado. */
export function PodOptions({
  number,
  detailed,
  onToggleDetailed,
  onEditTime,
}: {
  number: number;
  detailed: boolean;
  onToggleDetailed: () => void;
  /** Sin hora de inicio de la ronda no hay tiempo que anotar. */
  onEditTime?: () => void;
}) {
  return (
    <ActionMenu
      label={i18n.t('app.tournament.tableOptions', { number })}
      className="app-button app-button--icon app-button--quiet"
      actions={[
        {
          label: i18n.t(
            detailed ? 'app.tournament.singleWinner' : 'app.tournament.outcomePerPlayer',
          ),
          icon: detailed ? Crown : ListChecks,
          onSelect: onToggleDetailed,
        },
        ...(onEditTime
          ? [
              {
                label: i18n.t('app.tournament.tableTimeEdit'),
                icon: Timer,
                onSelect: onEditTime,
              },
            ]
          : []),
      ]}
    />
  );
}
