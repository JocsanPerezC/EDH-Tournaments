import { Skeleton, SkeletonRegion } from '@/components/feedback/Skeleton';
import i18n from '@/i18n';

/** Encabezado, pestañas y mesas mientras llega el torneo. */
export function PublicViewSkeleton() {
  return (
    <main className="public-scoreboard">
      <SkeletonRegion label={i18n.t('app.public.loading')} className="public-scoreboard__wrap">
        <div className="app-skeleton-card">
          <Skeleton width="5rem" />
          <Skeleton width="9rem" />
          <Skeleton variant="title" width="55%" />
          <Skeleton variant="pill" />
        </div>
        <div className="app-skeleton-card__row public-scoreboard__skeleton-nav">
          <Skeleton variant="pill" width="7rem" />
          <Skeleton variant="pill" width="6rem" />
          <Skeleton variant="pill" width="7rem" />
        </div>
        <div className="public-round__tables">
          {Array.from({ length: 4 }, (_, table) => (
            <div key={table} className="app-skeleton-card">
              <Skeleton variant="title" width="40%" />
              {Array.from({ length: 4 }, (_, seat) => (
                <Skeleton key={seat} width={seat % 2 ? '65%' : '80%'} />
              ))}
            </div>
          ))}
        </div>
      </SkeletonRegion>
    </main>
  );
}
