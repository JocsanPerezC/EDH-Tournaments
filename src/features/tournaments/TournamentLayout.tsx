import { Link, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';
import { useTournament, useTournaments } from '@/state/TournamentContext';
import { useAuth } from '@/state/AuthContext';
import { Notice } from '@/components/feedback/Notice';
import { Button } from '@/components/ui/button';
import i18n from '@/i18n';

import { Layout } from '@/components/layout/Layout';
import { PageLine } from '@/components/layout/PageLine';
import { SectionTabs } from '@/components/layout/SectionTabs';
import { tournamentNavigation } from '@/components/layout/tournamentNavigation';
import { Overview } from '@/features/tournaments/Overview';
import { StandingsPage } from '@/features/tournaments/StandingsPage';
import { Players } from '@/features/tournaments/Players';
import { FreeTables } from '@/features/tournaments/FreeTables';
import { Rounds } from '@/features/tournaments/Rounds';
import { Settings } from '@/features/tournaments/Settings';

/** La sección abierta, para el título accesible; a la vista la marca su pestaña. */
const titles: Record<string, string> = {
  players: 'app.shell.players',
  rounds: 'app.shell.rounds',
  standings: 'app.shell.standings',
  statistics: 'app.shell.standings',
  settings: 'app.shell.settings',
};

export function TournamentLayout() {
  const { id, '*': path = '' } = useParams();
  const tournament = useTournament(id);
  const page = path.split('/')[0];
  const section =
    page === 'rounds' && tournament?.freeTables ? 'app.freeTables.tables' : titles[page];
  const { ready, remoteError, refreshTournaments } = useTournaments();
  const { isAdmin, isSuperAdmin, isPlayer, loading } = useAuth();
  if (loading || !ready)
    return (
      <Layout wide>
        <div className="app-loading-note">
          <i />
          <span>{i18n.t('app.common.loading')}</span>
        </div>
      </Layout>
    );
  // El superadministrador puede gestionar cualquier torneo (RLS: is_tournament_owner);
  // un admin normal solo tiene lectura y vuelve a la consola.
  if (isAdmin && !isSuperAdmin) return <Navigate to="/admin" replace />;
  if (isPlayer) return <Navigate to="/dashboard" replace />;
  if (!tournament)
    return (
      <Layout>
        <Notice error>{i18n.t('app.tournament.notFound')}</Notice>
      </Layout>
    );
  return (
    <Layout wide inside="tournament">
      <PageLine
        title={
          <h1>
            {tournament.name}
            {section && <span className="sr-only">: {i18n.t(section)}</span>}
          </h1>
        }
        tabs={
          <SectionTabs
            label={i18n.t('app.shell.tournamentNavigation')}
            items={tournamentNavigation(tournament)}
          />
        }
        side={
          tournament.eventId &&
          !isAdmin && (
            <Link
              className="app-button app-button--secondary"
              to={'/eventos/' + tournament.eventId}
              title={i18n.t('app.events.backToEvent')}
            >
              <CalendarDays size={16} aria-hidden />
              <span>{i18n.t('app.events.backToEvent')}</span>
            </Link>
          )
        }
      />
      {/* Fijo, no un aviso que se va: algo no llegó a Supabase y el organizador debe saberlo. */}
      {remoteError && (
        <div className="app-inline-error tournament-sync-error" role="alert">
          <span>{i18n.t('app.tournament.syncError', { message: remoteError })}</span>
          <Button
            type="button"
            variant="outline"
            className="app-button app-button--secondary"
            onClick={() => void refreshTournaments()}
          >
            {i18n.t('app.tournament.syncReload')}
          </Button>
        </div>
      )}
      <Routes>
        <Route index element={<Overview />} />
        <Route path="players" element={<Players />} />
        <Route
          path="rounds"
          element={tournament.freeTables ? <FreeTables tournament={tournament} /> : <Rounds />}
        />
        <Route path="standings" element={<StandingsPage />} />
        {/* Las estadísticas eran una sección aparte: los enlaces viejos siguen funcionando. */}
        <Route path="statistics" element={<Navigate to="../standings?view=statistics" replace />} />
        <Route path="settings" element={<Settings />} />
      </Routes>
    </Layout>
  );
}
