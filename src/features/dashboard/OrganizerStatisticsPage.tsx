import { useSearchParams } from 'react-router-dom';
import { BarChart3 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/state/AuthContext';
import { useTournaments } from '@/state/TournamentContext';
import type { Tournament } from '@/domain/types';
import { useEventNames } from '@/features/dashboard/useEventNames';
import { FilterSelect, type FilterOption } from '@/components/ui/FilterControls';
import { Notice } from '@/components/feedback/Notice';
import { StatisticsSkeleton } from '@/components/feedback/Skeleton';
import { OrganizerStatisticsLedger } from '@/features/dashboard/components/OrganizerStatisticsLedger';

/** Valor del filtro para los torneos que no pertenecen a un evento. */
const STANDALONE = 'sin-evento';

/** Estadísticas del organizador: se calculan con sus torneos, ya cargados en la app. */
export function OrganizerStatisticsPage() {
  const { t } = useTranslation();
  const { tournaments, ready, remoteError } = useTournaments();
  const { user } = useAuth();
  const own = tournaments.filter((tournament) => tournament.ownerId === user?.id);
  const eventNames = useEventNames(own);
  const [params, setParams] = useSearchParams();
  const scopeOf = (tournament: Tournament) => tournament.eventId ?? STANDALONE;
  const inScope = (id: string) => own.filter((tournament) => scopeOf(tournament) === id);
  const options: FilterOption<string>[] = [
    { value: '', label: t('app.organizerStatistics.allTournaments'), count: own.length },
    ...[...(eventNames ?? [])].map(([value, label]) => ({
      value,
      label,
      count: inScope(value).length,
    })),
    {
      value: STANDALONE,
      label: t('app.organizerStatistics.standalone'),
      count: inScope(STANDALONE).length,
    },
  ].filter((option) => !option.value || option.count > 0);
  // Un enlace a un evento que ya no existe muestra todos los torneos.
  const scope = options.find((option) => option.value === params.get('evento'))?.value ?? '';
  return (
    <div className="dashboard-board player-statistics organizer-statistics">
      <header className="dashboard-board__header">
        <div>
          <h1 className="flex items-center gap-3">
            <BarChart3 className="size-7 shrink-0 text-accent" aria-hidden="true" />
            {t('app.organizerStatistics.title')}
          </h1>
        </div>
        {ready && options.length > 2 && (
          <FilterSelect
            label={t('app.organizerStatistics.scope')}
            options={options}
            value={scope}
            onChange={(value) => setParams(value ? { evento: value } : {}, { replace: true })}
          />
        )}
      </header>
      {!ready && <StatisticsSkeleton label={t('app.common.loading')} count={4} />}
      {remoteError && (
        <div className="mb-4">
          <Notice error>{remoteError}</Notice>
        </div>
      )}
      {ready && (
        <OrganizerStatisticsLedger key={scope} tournaments={scope ? inScope(scope) : own} />
      )}
    </div>
  );
}
