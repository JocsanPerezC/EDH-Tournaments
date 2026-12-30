import { Info } from 'lucide-react';
import { StandingsOrder, type StandingsRules } from '@/components/tournament/StandingsInfo';
import i18n from '@/i18n';

/**
 * Qué significa cada dato de la clasificación. Va debajo de la tarjeta y solo en celular: en
 * computadora lo explica cada columna de `StandingsTable`. Con `rules` explica también cómo se
 * ordena y sale siempre; sin ellas, eso está en el «⋯» de la pantalla.
 */
export function StandingsHelp({ rules }: { rules?: StandingsRules }) {
  const explanations = [
    [i18n.t('app.tournament.record'), i18n.t('app.tournament.recordHelp')],
    [i18n.t('app.common.winRate'), i18n.t('app.common.winRateHelp')],
    [i18n.t('app.tournament.opponentStrength'), i18n.t('app.tournament.opponentHelp')],
    [i18n.t('app.tournament.averageWinTime'), i18n.t('app.tournament.averageWinTimeHelp')],
  ];
  return (
    <details className={`standings-help ${rules ? 'has-order' : ''}`}>
      <summary>
        <Info aria-hidden />
        {i18n.t('app.tournament.statsHelp')}
      </summary>
      {explanations.map(([label, text]) => (
        <p key={label}>
          <strong>{label}:</strong> {text}
        </p>
      ))}
      {rules && (
        <>
          <p>
            <strong>{i18n.t('app.tournament.standingsInfo.title')}:</strong>{' '}
            {i18n.t('app.tournament.standingsInfo.description')}
          </p>
          <StandingsOrder rules={rules} />
          <p>{i18n.t('app.tournament.standingsInfo.outcomes')}</p>
        </>
      )}
    </details>
  );
}
