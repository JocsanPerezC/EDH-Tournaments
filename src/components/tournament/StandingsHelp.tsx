import { Info } from 'lucide-react';
import i18n from '@/i18n';

/**
 * Qué significa cada dato de la clasificación. Va debajo de la tarjeta y solo en celular: en
 * computadora lo explica cada columna de `StandingsTable`.
 */
export function StandingsHelp({ tracksKills }: { tracksKills: boolean }) {
  const explanations = [
    [i18n.t('app.tournament.record'), i18n.t('app.tournament.recordHelp')],
    [i18n.t('app.common.winRate'), i18n.t('app.common.winRateHelp')],
    [
      i18n.t('app.tournament.opponentStrength'),
      i18n.t(
        tracksKills ? 'app.tournament.opponentHelp' : 'app.tournament.opponentHelpWithoutKills',
      ),
    ],
    [i18n.t('app.tournament.averageWinTime'), i18n.t('app.tournament.averageWinTimeHelp')],
  ];
  return (
    <details className="standings-help">
      <summary>
        <Info aria-hidden />
        {i18n.t('app.tournament.statsHelp')}
      </summary>
      {explanations.map(([label, text]) => (
        <p key={label}>
          <strong>{label}:</strong> {text}
        </p>
      ))}
    </details>
  );
}
