import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Notice } from '@/components/feedback/Notice';
import { StatisticsSkeleton } from '@/components/feedback/Skeleton';
import { OrganizerStatisticsLedger } from '@/components/statistics/OrganizerStatisticsLedger';
import { FilterSelect, type FilterOption } from '@/components/ui/FilterControls';
import type { Tournament } from '@/domain/types';
import { useEventNames } from '@/features/dashboard/useEventNames';
import { useTournaments } from '@/state/TournamentContext';

/** Valor del filtro para los torneos que no pertenecen a un evento. */
const STANDALONE = 'sin-evento';

/** Estadísticas del organizador: se calculan con sus torneos, ya cargados en la app. */
export function OrganizerStatistics({ tournaments: own }: { tournaments: Tournament[] }) {
  const { t } = useTranslation();
  const { ready, remoteError } = useTournaments();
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
    <div className="organizer-statistics">
      {ready && options.length > 2 && (
        <div className="organizer-statistics__scope">
          <FilterSelect
            label={t('app.organizerStatistics.scope')}
            options={options}
            value={scope}
            onChange={(value) => setParams(value ? { evento: value } : {}, { replace: true })}
          />
        </div>
      )}
      {remoteError && (
        <div className="mb-4">
          <Notice error>{remoteError}</Notice>
        </div>
      )}
      {ready ? (
        <OrganizerStatisticsLedger key={scope} tournaments={scope ? inScope(scope) : own} />
      ) : (
        <StatisticsSkeleton label={t('app.common.loading')} count={4} />
      )}
    </div>
  );
}
