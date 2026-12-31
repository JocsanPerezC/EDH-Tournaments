import { useState } from 'react';
import { Info } from 'lucide-react';
import { StandingsOrder, type StandingsRules } from '@/components/tournament/StandingsInfo';
import { standingsDescription } from '@/components/tournament/standingsDescription';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { Modal } from '@/components/ui/modal';
import i18n from '@/i18n';

/**
 * Debajo de la tarjeta de una clasificación: abre en una ventana qué significa cada dato. Solo sale
 * en celular, porque en computadora lo explica cada columna de `StandingsTable`. Con `rules` explica
 * también cómo se ordena y sale siempre; sin ellas, eso está en el «⋯» de la pantalla.
 */
export function StandingsHelp({ rules }: { rules?: StandingsRules }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`standings-help ${rules ? 'has-order' : ''}`}>
      <button
        type="button"
        className="events-link"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Info size={16} aria-hidden />
        {i18n.t('app.tournament.statsHelp')}
      </button>
      {open && <StandingsHelpDialog rules={rules} onClose={() => setOpen(false)} />}
    </div>
  );
}

function StandingsHelpDialog({ rules, onClose }: { rules?: StandingsRules; onClose: () => void }) {
  const explanations = [
    [i18n.t('app.tournament.record'), i18n.t('app.tournament.recordHelp')],
    [i18n.t('app.common.winRate'), i18n.t('app.common.winRateHelp')],
    [i18n.t('app.tournament.opponentStrength'), i18n.t('app.tournament.opponentHelp')],
    [i18n.t('app.tournament.averageWinTime'), i18n.t('app.tournament.averageWinTimeHelp')],
  ];
  return (
    <Modal title={i18n.t('app.tournament.statsHelp')} onClose={onClose}>
      <dl className="standings-help__data">
        {explanations.map(([label, text]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
      {rules && (
        <section className="standings-help__order">
          <h3>{i18n.t('app.tournament.standingsInfo.title')}</h3>
          <p>{standingsDescription(rules)}</p>
          <StandingsOrder rules={rules} />
          <p>{i18n.t('app.tournament.standingsInfo.outcomes')}</p>
        </section>
      )}
      <div className="mt-5 flex justify-end">
        <Button className={primary} onClick={onClose}>
          {i18n.t('app.tournament.standingsInfo.close')}
        </Button>
      </div>
    </Modal>
  );
}
