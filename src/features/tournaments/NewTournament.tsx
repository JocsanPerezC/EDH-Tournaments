import { useSearchParams } from 'react-router-dom';
import { useTournaments } from '@/state/TournamentContext';
import { useAuth } from '@/state/AuthContext';
import { Layout } from '@/components/layout/Layout';
import i18n from '@/i18n';
import { NewTournamentForm } from '@/features/tournaments/components/NewTournamentForm';

/**
 * Nuevo torneo. Con `?repetir=<id>` (desde "Repetir torneo" del Inicio) copia la configuración
 * de un torneo propio: formato, rondas, límites y reglas; el nombre se escribe de nuevo.
 */
export function NewTournament() {
  const { tournaments, ready } = useTournaments();
  const { user } = useAuth();
  const [params] = useSearchParams();
  const repeatId = params.get('repetir');
  const source = repeatId
    ? tournaments.find(
        (tournament) => tournament.id === repeatId && tournament.ownerId === user?.id,
      )
    : undefined;
  if (repeatId && !ready)
    return (
      <Layout>
        <div className="app-loading-note">
          <i />
          <span>{i18n.t('app.common.loading')}</span>
        </div>
      </Layout>
    );
  return <NewTournamentForm key={source?.id ?? 'new'} source={source} />;
}
