import { Link, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';
import { useTournament, useTournaments } from '@/state/TournamentContext';
import { useAuth } from '@/state/AuthContext';
import { Badge } from '@/components/ui/Badge';
import { useEventState } from '@/features/tournaments/useEventState';
import { EditionNumber } from '@/components/tournament/EditionNumber';
import { Notice } from '@/components/feedback/Notice';
import { Button } from '@/components/ui/button';
import i18n from '@/i18n';

import { Layout } from '@/components/layout/Layout';
import { Overview } from '@/features/tournaments/Overview';
import { StandingsPage } from '@/features/tournaments/StandingsPage';
import { Players } from '@/features/tournaments/Players';
import { Rounds } from '@/features/tournaments/Rounds';
import { Settings } from '@/features/tournaments/Settings';

export function TournamentLayout() {
  const { id } = useParams();
  const tournament = useTournament(id);
  const { ready, remoteError, refreshTournaments } = useTournaments();
  const { isAdmin, isSuperAdmin, isPlayer, loading } = useAuth();
  const eventState = useEventState(tournament?.eventId);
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
    <Layout wide tournament={{ id: tournament.id, name: tournament.name }}>
      <header className="tournament-masthead">
        <div>
          <p>{tournament.format}</p>
          <h1>{tournament.name}</h1>
          {tournament.eventId && (
            <div className="events-actions tournament-masthead__event">
              <EditionNumber
                number={tournament.eventNumber}
                total={eventState?.target}
                name={tournament.name}
              />
              {!isAdmin && (
                <Link className="events-link" to={'/eventos/' + tournament.eventId}>
                  <CalendarDays size={16} aria-hidden />
                  {i18n.t('app.events.backToEvent')}
                </Link>
              )}
            </div>
          )}
        </div>
        <Badge>{tournament.status}</Badge>
      </header>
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
        <Route path="rounds" element={<Rounds />} />
        <Route path="standings" element={<StandingsPage />} />
        {/* Las estadísticas eran una sección aparte: los enlaces viejos siguen funcionando. */}
        <Route path="statistics" element={<Navigate to="../standings?view=statistics" replace />} />
        <Route path="settings" element={<Settings />} />
      </Routes>
    </Layout>
  );
}
