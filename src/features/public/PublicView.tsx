import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useCallback, useEffect, useId, useState } from 'react';
import { BackLink, CloseTabButton } from '@/components/layout/BackLink';
import { PageCover, PageCoverImage } from '@/components/layout/PageCover';
import { PageLine } from '@/components/layout/PageLine';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { useAuth } from '@/state/AuthContext';
import { loadPublicTournament } from '@/data/tournamentRepository';
import { loadPlayerTournaments } from '@/data/playerRepository';
import { findParticipant, tournamentWinners } from '@/domain/playerSpot';
import { tournamentCompanion } from '@/domain/companion';
import { hasWinners, tournamentImage, type Tournament } from '@/domain/types';
import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  Hourglass,
  Info,
  MapPin,
  Projector,
  SearchX,
  Trophy,
} from 'lucide-react';
import { foreignCountry } from '@/domain/countries';
import { venueArea } from '@/domain/venues';
import { tournamentStatistics } from '@/domain/statistics';
import { winMethodStatistics } from '@/domain/winMethodStatistics';
import { playingTables } from '@/domain/freeTables';
import { standings } from '@/domain/scoring';
import { BattleLedger } from '@/components/tournament/BattleLedger';
import { ToastViewport } from '@/components/ui/ToastViewport';
import { ShareStandings } from '@/components/tournament/ShareStandings';
import { StandingsPodium } from '@/components/tournament/StandingsPodium';
import { WinnersPhoto } from '@/components/tournament/WinnersPhoto';
import { StandingsHelp } from '@/components/tournament/StandingsHelp';
import { StandingsTable } from '@/components/tournament/StandingsTable';
import { CompanionLink } from '@/components/tournament/CompanionLink';
import { RoundPath } from '@/components/tournament/RoundPath';
import { TournamentRuleTags } from '@/components/tournament/TournamentRuleTags';
import { EditionNumber } from '@/components/tournament/EditionNumber';
import { TabList } from '@/components/ui/TabList';
import { ShareButton } from '@/components/ui/ShareButton';
import { canCloseTab } from '@/lib/appTab';
import { publicAppUrl } from '@/lib/publicUrl';
import i18n from '@/i18n';
import { backLink } from '@/features/public/backLink';
import { TableViewButton } from '@/features/public/components/TableViewButton';
import { PublicTables } from '@/features/public/components/PublicTables';
import { PublicRound } from '@/features/public/components/PublicRound';
import { PublicScreen } from '@/features/public/components/PublicScreen';
import { VenueModal } from '@/features/public/components/VenueModal';
import { PublicViewSkeleton } from '@/features/public/components/PublicViewSkeleton';

export function PublicView() {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const panelId = useId();
  const location = useLocation();
  const { user, isPlayer } = useAuth();
  const [tournament, setTournament] = useState<Tournament>();
  const [loading, setLoading] = useState(true);
  // Nombre con el que el jugador con sesión está inscrito, para marcar su fila y su mesa.
  const [youName, setYouName] = useState<string>();
  // La vista no se actualiza sola: el botón «Actualizar» la recarga.
  const [refreshing, setRefreshing] = useState(false);
  const [venueOpen, setVenueOpen] = useState(false);
  useEffect(() => {
    let active = true;
    void loadPublicTournament(slug ?? '')
      .then((data) => {
        if (!active) return;
        setTournament(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);
  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      setTournament(await loadPublicTournament(slug ?? ''));
    } catch {
      // Sin conexión: se queda lo que ya estaba en pantalla.
    } finally {
      setRefreshing(false);
    }
  }, [slug]);
  const tournamentId = tournament?.id;
  useEffect(() => {
    if (!user || !isPlayer || !tournamentId) return;
    let active = true;
    void loadPlayerTournaments()
      .then((items) => {
        if (active) setYouName(items.find((item) => item.id === tournamentId)?.participantName);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [user, isPlayer, tournamentId]);
  if (loading) return <PublicViewSkeleton />;
  if (!tournament)
    return (
      <main className="public-scoreboard public-scoreboard--status">
        <div className="app-empty-state">
          <span aria-hidden>
            <SearchX />
          </span>
          <p>{i18n.t('app.public.unavailable')}</p>
          <Link to={user ? '/dashboard' : '/'} className="app-button app-button--secondary">
            {i18n.t(user ? 'app.public.back' : 'app.public.goHome')}
          </Link>
        </div>
      </main>
    );
  const round =
    tournament.rounds.find((item) => item.id === searchParams.get('round')) ??
    tournament.rounds.at(-1);
  const viewParam = searchParams.get('view');
  // `podium` es el nombre anterior de la clasificación: los enlaces viejos siguen funcionando.
  // Sin vista elegida, un torneo terminado abre en la clasificación.
  const view =
    viewParam === 'standings' || viewParam === 'podium'
      ? 'standings'
      : viewParam === 'statistics' || viewParam === 'round'
        ? viewParam
        : tournament.status === 'finalizado'
          ? 'standings'
          : 'round';
  const viewParams = (targetView: typeof view, roundId = round?.id) => {
    const params = new URLSearchParams({ view: targetView });
    if (roundId) params.set('round', roundId);
    return params;
  };
  const publicPath = (targetView: typeof view, roundId = round?.id) =>
    `/t/${tournament.publicSlug}?${viewParams(targetView, roundId)}`;
  if (viewParam === 'screen')
    return (
      <PublicScreen
        tournament={tournament}
        closeTo={publicPath('round')}
        onRefresh={() => void refresh()}
      />
    );
  const image = tournamentImage(tournament);
  const rows = standings(tournament);
  const link = { url: publicAppUrl(`/t/${tournament.publicSlug}`), title: tournament.name };
  const tracksKills = tournament.tracksKills !== false;
  const tracksFirstBlood = tournament.tracksFirstBlood === true;
  const youId = youName ? findParticipant(tournament, youName)?.id : undefined;
  const back = backLink(location.state, {
    signedIn: Boolean(user),
    playedAndFinished: Boolean(youId) && tournament.status === 'finalizado',
  });
  const winners = tournamentWinners(tournament);
  const status =
    tournament.status === 'finalizado'
      ? winners.length
        ? i18n.t('app.public.finishedWinner', {
            count: winners.length,
            names: new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(winners),
          })
        : i18n.t('app.public.finished')
      : !tournament.rounds.length
        ? i18n.t('app.public.notStarted')
        : tournament.freeTables
          ? i18n.t('app.freeTables.playing', { count: playingTables(tournament).length })
          : i18n.t('app.public.roundOf', {
              round: tournament.rounds.length,
              total: tournament.plannedRounds,
            });
  return (
    <main className="public-scoreboard">
      <div className="public-scoreboard__wrap">
        {canCloseTab() && !location.state ? (
          <CloseTabButton />
        ) : (
          <BackLink to={back.to} label={i18n.t(back.label)} />
        )}
        <PageLine
          title={<h1>{tournament.name}</h1>}
          side={
            <>
              <RefreshButton refreshing={refreshing} onClick={() => void refresh()} />
              {/* Para el televisor de la tienda: en un celular no hace falta. */}
              <Link
                to={`/t/${tournament.publicSlug}?view=screen`}
                className="app-button app-button--secondary is-wide-only"
              >
                <Projector size={16} aria-hidden />
                {i18n.t('app.public.screen')}
              </Link>
              {tournament.isPublic ? (
                <ShareStandings tournament={tournament} rows={rows} link={link} />
              ) : (
                !tournament.eventId && <ShareButton {...link} />
              )}
            </>
          }
        />
        <PageCover
          image={
            image && (
              <PageCoverImage
                src={image}
                alt={i18n.t('app.tournament.imageAlt', { name: tournament.name })}
              />
            )
          }
          more={
            <>
              <TournamentRuleTags tournament={tournament} />
              {(tournament.eventId || tournament.venueId || tournamentCompanion(tournament)) && (
                <div className="page-cover__links">
                  {tournament.eventId && (
                    <Link className="events-link" to={'/e/' + tournament.eventId}>
                      <CalendarDays size={16} aria-hidden />
                      {i18n.t('app.events.backToEvent')}
                    </Link>
                  )}
                  {tournament.venueId && (
                    <Link
                      className="events-link"
                      to={'/s/' + tournament.venueId}
                      aria-haspopup="dialog"
                      onClick={(event) => {
                        // Con Ctrl o el botón central sigue abriendo su página en otra pestaña.
                        if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                        event.preventDefault();
                        setVenueOpen(true);
                      }}
                    >
                      <MapPin size={16} aria-hidden />
                      {/* Sin 20270108120000 la base solo manda el enlace, sin el nombre. */}
                      {tournament.venuePlace ? (
                        <>
                          <span className="sr-only">{i18n.t('app.venues.where')}: </span>
                          {tournament.venuePlace.name} ·{' '}
                          {venueArea(
                            tournament.venuePlace,
                            foreignCountry(tournament.venuePlace, i18n.language),
                          )}
                        </>
                      ) : (
                        i18n.t('app.venues.profile')
                      )}
                    </Link>
                  )}
                  <CompanionLink url={tournamentCompanion(tournament)} />
                </div>
              )}
              {tournament.information && (
                <section className="page-cover__note">
                  <Info size={18} aria-hidden />
                  <div>
                    <h2>{i18n.t('app.tournament.information')}</h2>
                    <p>{tournament.information}</p>
                  </div>
                </section>
              )}
            </>
          }
        >
          <EditionNumber number={tournament.eventNumber} name={tournament.name} />
          <span>
            {tournament.format} · <strong>{status}</strong>
          </span>
        </PageCover>
        <div className="page-tabs">
          <TabList
            id={panelId}
            label={i18n.t('app.public.sections')}
            value={view}
            onChange={(key) =>
              setSearchParams(viewParams(key), { replace: true, state: location.state })
            }
            tabs={[
              {
                key: 'round',
                label: i18n.t(
                  tournament.freeTables ? 'app.freeTables.tables' : 'app.public.currentRound',
                ),
                icon: ClipboardList,
              },
              { key: 'standings', label: i18n.t('app.public.standings'), icon: Trophy },
              { key: 'statistics', label: i18n.t('app.public.statistics'), icon: BarChart3 },
            ]}
          />
        </div>
        <div id={panelId} role="tabpanel" aria-labelledby={`${panelId}-${view}`}>
          {view === 'round' && tournament.freeTables && (
            <PublicTables tournament={tournament} youId={youId} />
          )}
          {view === 'round' && !tournament.freeTables && (
            <div className="app-panel round-top">
              <RoundPath
                rounds={tournament.rounds}
                planned={tournament.plannedRounds}
                selectedId={round?.id}
                linkTo={(id) => ({ to: publicPath('round', id), state: location.state })}
              />
              {round && <TableViewButton />}
            </div>
          )}
          {view === 'round' &&
            !tournament.freeTables &&
            (round ? (
              <PublicRound key={round.id} tournament={tournament} round={round} youId={youId} />
            ) : (
              <section className="app-empty-state">
                <span aria-hidden>
                  <Hourglass />
                </span>
                <p>{i18n.t('app.public.firstRound')}</p>
              </section>
            ))}
          {view === 'standings' &&
            (rows.length > 0 ? (
              <>
                <section className="public-podium" aria-labelledby="public-standings-title">
                  <h2 id="public-standings-title" className="sr-only">
                    {i18n.t('app.public.standings')}
                  </h2>
                  <WinnersPhoto tournament={tournament} />
                  <StandingsPodium
                    rows={rows}
                    tracksKills={tracksKills}
                    freeTables={tournament.freeTables}
                    crowned={hasWinners(tournament)}
                    tournamentId={tournament.id}
                  />
                  <StandingsTable
                    rows={rows}
                    tracksKills={tracksKills}
                    tracksFirstBlood={tracksFirstBlood}
                    tieBreakers={tournament.tieBreakers}
                    freeTables={tournament.freeTables}
                    youId={youId}
                    className="public-podium__standings"
                  />
                </section>
                <StandingsHelp rules={tournament} />
              </>
            ) : (
              <section className="app-empty-state">
                <span aria-hidden>
                  <Hourglass />
                </span>
                <p>{i18n.t('app.public.firstRound')}</p>
              </section>
            ))}
          {view === 'statistics' && (
            <section className="public-scoreboard__statistics">
              <BattleLedger
                statistics={tournamentStatistics(tournament)}
                winMethods={winMethodStatistics(tournament)}
                tracksKills={tracksKills}
                tracksFirstBlood={tracksFirstBlood}
              />
            </section>
          )}
        </div>
      </div>
      {venueOpen && tournament.venueId && (
        <VenueModal
          id={tournament.venueId}
          name={tournament.venuePlace?.name}
          onClose={() => setVenueOpen(false)}
        />
      )}
      <ToastViewport />
    </main>
  );
}
