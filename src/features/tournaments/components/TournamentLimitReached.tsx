import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Layout } from '@/components/layout/Layout';
import { panel, primary } from '@/components/ui/classes';
import { maxTournamentsPerOrganizer } from '@/domain/tournamentLimits';

/** En lugar del formulario, cuando la cuenta ya tiene todos los torneos que caben. */
export function TournamentLimitReached() {
  const { t } = useTranslation();
  return (
    <Layout>
      <section className={`${panel} tournament-limit`}>
        <h1>{t('app.tournamentLimit.title', { count: maxTournamentsPerOrganizer })}</h1>
        <p>{t('app.tournamentLimit.text')}</p>
        <p>{t('app.tournamentLimit.warning')}</p>
        <div className="tournament-limit__actions">
          <Link className={primary} to="/dashboard/tournaments?estado=finalizado">
            {t('app.tournamentLimit.finished')}
          </Link>
          <Link className="app-button app-button--secondary" to="/eventos">
            {t('app.tournamentLimit.events')}
          </Link>
        </div>
      </section>
    </Layout>
  );
}
