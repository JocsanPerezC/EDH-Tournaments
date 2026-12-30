import { useState } from 'react';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { primary } from '@/components/ui/classes';
import { activeTieBreakers } from '@/domain/tieBreakers';
import type { Tournament } from '@/domain/types';
import i18n from '@/i18n';

type Rules = Pick<Tournament, 'tracksKills' | 'tracksFirstBlood' | 'tieBreakers'>;

/** Debajo de una clasificación sin menú «⋯»: abre cómo se ordena, con su desempate. */
export function StandingsInfo({ rules }: { rules: Rules }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="events-link standings-info"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Info size={16} aria-hidden />
        {i18n.t('app.tournament.standingsInfo.button')}
      </button>
      {open && <StandingsInfoDialog rules={rules} onClose={() => setOpen(false)} />}
    </>
  );
}

export function StandingsInfoDialog({ rules, onClose }: { rules: Rules; onClose: () => void }) {
  return (
    <Modal
      title={i18n.t('app.tournament.standingsInfo.title')}
      description={i18n.t('app.tournament.standingsInfo.description')}
      onClose={onClose}
    >
      <ol className="list-decimal space-y-3 pl-5 text-sm leading-6 text-muted-foreground">
        {(['points', 'results', 'winRate', ...activeTieBreakers(rules), 'shared'] as const).map(
          (step) => (
            <li key={step}>{i18n.t(`app.tournament.standingsInfo.${step}`)}</li>
          ),
        )}
      </ol>
      <p className="mt-4 text-xs leading-5 text-muted-foreground">
        {i18n.t('app.tournament.standingsInfo.outcomes')}
      </p>
      <div className="mt-5 flex justify-end">
        <Button className={primary} onClick={onClose}>
          {i18n.t('app.tournament.standingsInfo.close')}
        </Button>
      </div>
    </Modal>
  );
}
