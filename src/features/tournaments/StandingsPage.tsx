import { useId } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BarChart3, Trophy } from 'lucide-react';
import { TabList } from '@/components/ui/TabList';
import { useTournaments } from '@/state/TournamentContext';
import { Current } from '@/features/tournaments/currentTournament';
import { StandingsActions } from '@/features/tournaments/components/StandingsActions';
import { Standings } from '@/features/tournaments/components/Standings';
import { Statistics } from '@/features/tournaments/Statistics';
import i18n from '@/i18n';

/** Clasificación de un torneo: la tabla, con su menú, y sus estadísticas; la pestaña queda en `?view=`. */
export function StandingsPage() {
  const id = useId();
  const tournament = Current();
  const { standingsFor } = useTournaments();
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'statistics' ? 'statistics' : 'table';
  return (
    <>
      <div className="tab-switch has-menu">
        <TabList
          id={id}
          label={i18n.t('app.tournament.standings')}
          value={view}
          onChange={(key) =>
            setParams(key === 'statistics' ? { view: key } : {}, { replace: true })
          }
          tabs={[
            { key: 'table', label: i18n.t('app.tournament.standingsTable'), icon: Trophy },
            { key: 'statistics', label: i18n.t('app.shell.statistics'), icon: BarChart3 },
          ]}
        />
        {view === 'table' && (
          <StandingsActions tournament={tournament} rows={standingsFor(tournament.id)} />
        )}
      </div>
      <div id={id} role="tabpanel" aria-labelledby={`${id}-${view}`}>
        {view === 'statistics' ? <Statistics /> : <Standings />}
      </div>
    </>
  );
}
