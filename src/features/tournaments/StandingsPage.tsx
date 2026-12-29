import { useId } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BarChart3, Trophy } from 'lucide-react';
import { TabList } from '@/components/ui/TabList';
import { Standings } from '@/features/tournaments/components/Standings';
import { Statistics } from '@/features/tournaments/Statistics';
import i18n from '@/i18n';

/** Clasificación de un torneo: la tabla y sus estadísticas; la pestaña queda en `?view=`. */
export function StandingsPage() {
  const id = useId();
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'statistics' ? 'statistics' : 'table';
  return (
    <>
      <TabList
        id={id}
        label={i18n.t('app.tournament.standings')}
        value={view}
        onChange={(key) => setParams(key === 'statistics' ? { view: key } : {}, { replace: true })}
        tabs={[
          { key: 'table', label: i18n.t('app.tournament.standingsTable'), icon: Trophy },
          { key: 'statistics', label: i18n.t('app.shell.statistics'), icon: BarChart3 },
        ]}
      />
      <div
        id={id}
        role="tabpanel"
        aria-labelledby={`${id}-${view}`}
        className="tournament-standings-panel"
      >
        {view === 'statistics' ? <Statistics /> : <Standings />}
      </div>
    </>
  );
}
