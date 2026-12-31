import { Crown, ListChecks, Timer, Undo2 } from 'lucide-react';
import { ActionMenu } from '@/components/ui/ActionMenu';
import i18n from '@/i18n';

/** Menú «⋯» de la mesa: lo que casi nunca hace falta al anotar un resultado. */
export function PodOptions({
  number,
  detailed,
  severalWinners,
  onToggleDetailed,
  onEditTime,
  onCancel,
}: {
  number: number;
  detailed: boolean;
  severalWinners: boolean;
  /** Falta con parejas fijas: el resultado es siempre de la pareja. */
  onToggleDetailed?: () => void;
  /** Sin hora de inicio de la ronda no hay tiempo que anotar. */
  onEditTime?: () => void;
  onCancel?: () => void;
}) {
  return (
    <ActionMenu
      label={i18n.t('app.tournament.tableOptions', { number })}
      className="app-button app-button--icon app-button--quiet"
      actions={[
        ...(onToggleDetailed
          ? [
              {
                label: i18n.t(
                  !detailed
                    ? 'app.tournament.outcomePerPlayer'
                    : severalWinners
                      ? 'app.tournament.singleSide'
                      : 'app.tournament.singleWinner',
                ),
                icon: detailed ? Crown : ListChecks,
                onSelect: onToggleDetailed,
              },
            ]
          : []),
        ...(onEditTime
          ? [
              {
                label: i18n.t('app.tournament.tableTimeEdit'),
                icon: Timer,
                onSelect: onEditTime,
              },
            ]
          : []),
        ...(onCancel
          ? [{ label: i18n.t('app.freeTables.back'), icon: Undo2, onSelect: onCancel }]
          : []),
      ]}
    />
  );
}
