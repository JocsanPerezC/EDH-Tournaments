import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import i18n from '@/i18n';

/** Anterior y siguiente entre las rondas del torneo. */
export function RoundSwitcher({
  rounds,
  index: selectedIndex,
  planned,
  onOpen,
}: {
  rounds: { id: string; number: number }[];
  index: number;
  planned: number;
  onOpen: (roundId: string) => void;
}) {
  return (
    <div className="round-switcher">
      <Button
        disabled={selectedIndex <= 0}
        variant="outline"
        className="app-button app-button--secondary"
        aria-label={i18n.t('app.common.previous')}
        title={i18n.t('app.common.previous')}
        onClick={() => onOpen(rounds[selectedIndex - 1].id)}
      >
        <ChevronLeft size={18} aria-hidden />
      </Button>
      <span aria-live="polite">
        {i18n.t('app.tournament.roundOf', {
          number: rounds[selectedIndex].number,
          total: planned,
        })}
      </span>
      <Button
        disabled={selectedIndex >= rounds.length - 1}
        variant="outline"
        className="app-button app-button--secondary"
        aria-label={i18n.t('app.common.next')}
        title={i18n.t('app.common.next')}
        onClick={() => onOpen(rounds[selectedIndex + 1].id)}
      >
        <ChevronRight size={18} aria-hidden />
      </Button>
    </div>
  );
}
