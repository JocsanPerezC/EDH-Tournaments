import { useState } from 'react';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { primary } from '@/components/ui/classes';
import { activeTieBreakers } from '@/domain/tieBreakers';
import type { Tournament } from '@/domain/types';
import i18n from '@/i18n';

/** Botón «i» junto al título de una clasificación: explica cómo se ordena, con su desempate. */
export function StandingsInfo({
  rules,
}: {
  rules: Pick<Tournament, 'tracksKills' | 'tracksFirstBlood' | 'tieBreakers'>;
}) {
  const [open, setOpen] = useState(false);
  const label = i18n.t('app.tournament.standingsInfo.button');
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="app-help standings-info"
        aria-label={label}
        aria-haspopup="dialog"
        title={label}
        onClick={() => setOpen(true)}
      >
        <Info aria-hidden />
      </Button>
      {open && (
        <Modal
          title={i18n.t('app.tournament.standingsInfo.title')}
          description={i18n.t('app.tournament.standingsInfo.description')}
          onClose={() => setOpen(false)}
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
            <Button className={primary} onClick={() => setOpen(false)}>
              {i18n.t('app.tournament.standingsInfo.close')}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
