import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useCallback, useEffect, useState } from 'react';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { useAuth } from '@/state/AuthContext';
import { loadPublicTournament } from '@/data/tournamentRepository';
import { loadPlayerTournaments } from '@/data/playerRepository';
import { findParticipant, tournamentWinners } from '@/domain/playerSpot';
import { tournamentCompanion } from '@/domain/companion';
import { tournamentImage, type Tournament } from '@/domain/types';
import { ArrowLeft, CalendarDays, Droplets, Hourglass, Info, MapPin, SearchX } from 'lucide-react';
import { foreignCountry } from '@/domain/countries';
import { venueArea } from '@/domain/venues';
import { tournamentStatistics } from '@/domain/statistics';
import { winMethodStatistics } from '@/domain/winMethodStatistics';
import { standings } from '@/domain/scoring';
import { formatDuration, podDuration } from '@/domain/timing';
import { BattleLedger } from '@/components/tournament/BattleLedger';
import { Badge } from '@/components/ui/Badge';
import { RoundTimer } from '@/components/tournament/RoundTimer';
import { outcomeLabel } from '@/components/tournament/outcomeLabel';
import { ParticipantName } from '@/components/player/PlayerLink';
import { ToastViewport } from '@/components/ui/ToastViewport';
import { Avatar } from '@/components/ui/Avatar';
import { ShareStandings } from '@/components/tournament/ShareStandings';
import { StandingsPodium } from '@/components/tournament/StandingsPodium';
import { WinnersPhoto } from '@/components/tournament/WinnersPhoto';
import { StandingsHelp } from '@/components/tournament/StandingsHelp';
import { StandingsTable } from '@/components/tournament/StandingsTable';
import { WinMethodTag } from '@/components/tournament/WinMethodField';
import { CompanionLink } from '@/components/tournament/CompanionLink';
import { TournamentRuleTags } from '@/components/tournament/TournamentRuleTags';
import { EditionNumber } from '@/components/tournament/EditionNumber';
import { ShareButton } from '@/components/ui/ShareButton';
import { primary } from '@/components/ui/classes';
import { publicAppUrl } from '@/lib/publicUrl';
import i18n from '@/i18n';
import { backLink } from '@/features/public/backLink';
import { PublicViewSkeleton } from '@/features/public/components/PublicViewSkeleton';

export function PublicView() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const { user, isPlayer } = useAuth();
  const [tournament, setTournament] = useState<Tournament>();
  const [loading, setLoading] = useState(true);
  // Nombre con el que el jugador con sesión está inscrito, para marcar su fila y su mesa.
  const [youName, setYouName] = useState<string>();
  // Hora de la última carga. La vista no se actualiza sola: el botón «Actualizar» la recarga.
  const [loadedAt, setLoadedAt] = useState<Date>();
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => {
    let active = true;
    void loadPublicTournament(slug ?? '')
      .then((data) => {
        if (!active) return;
        setTournament(data);
        setLoadedAt(new Date());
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
      setLoadedAt(new Date());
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
  const publicPath = (targetView: typeof view, roundId = round?.id) => {
    const params = new URLSearchParams({ view: targetView });
    if (roundId) params.set('round', roundId);
    return `/t/${tournament.publicSlug}?${params.toString()}`;
  };
  const players = new Map(tournament.players.map((player) => [player.id, player]));
  const image = tournamentImage(tournament);
  const rows = standings(tournament);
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
      : tournament.rounds.length
        ? i18n.t('app.public.inProgress', {
            round: tournament.rounds.length,
            total: tournament.plannedRounds,
          })
        : i18n.t('app.public.notStarted');
  return (
    <main className="public-scoreboard">
      <div className="public-scoreboard__wrap">
        {/* Navegación de la página, fuera de la tarjeta del torneo. */}
        <div className="public-scoreboard__toolbar">
          <Link to={back.to} className="public-scoreboard__back">
            <ArrowLeft size={16} aria-hidden />
            {i18n.t(back.label)}
          </Link>
          <div className="public-scoreboard__refresh">
            {loadedAt && (
              <span aria-live="polite">
                {i18n.t('app.public.updatedAt', {
                  time: loadedAt.toLocaleTimeString(i18n.language, {
                    hour: 'numeric',
                    minute: '2-digit',
                  }),
                })}
              </span>
            )}
            <RefreshButton refreshing={refreshing} onClick={() => void refresh()} />
            {(!tournament.eventId || tournament.isPublic) && (
              <ShareButton
                url={publicAppUrl(`/t/${tournament.publicSlug}`)}
                title={tournament.name}
                className={primary}
              />
            )}
          </div>
        </div>
        <header className="public-scoreboard__masthead">
          {image && (
            <a className="public-scoreboard__image" href={image} target="_blank" rel="noreferrer">
              <img src={image} alt={i18n.t('app.tournament.imageAlt', { name: tournament.name })} />
            </a>
          )}
          <h1>{tournament.name}</h1>
          <div className="public-scoreboard__meta">
            <EditionNumber number={tournament.eventNumber} name={tournament.name} />
            <span>
              {tournament.format} · <strong>{status}</strong>
            </span>
          </div>
          <TournamentRuleTags tournament={tournament} />
          {(tournament.eventId || tournament.venueId || tournamentCompanion(tournament)) && (
            <div className="public-scoreboard__links">
              {tournament.eventId && (
                <Link className="events-link" to={'/e/' + tournament.eventId}>
                  <CalendarDays size={16} aria-hidden />
                  {i18n.t('app.events.backToEvent')}
                </Link>
              )}
              {tournament.venueId && (
                <Link className="events-link" to={'/s/' + tournament.venueId}>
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
        </header>
        {tournament.information && (
          <section className="public-scoreboard__notice">
            <Info aria-hidden />
            <div>
              <h2>{i18n.t('app.tournament.information')}</h2>
              <p>{tournament.information}</p>
            </div>
          </section>
        )}
        <nav className="public-scoreboard__view-nav" aria-label={i18n.t('app.public.sections')}>
          {(
            [
              ['round', i18n.t('app.public.currentRound')],
              ['standings', i18n.t('app.public.standings')],
              ['statistics', i18n.t('app.public.statistics')],
            ] as const
          ).map(([targetView, label]) => (
            <Link
              key={targetView}
              to={publicPath(targetView)}
              state={location.state}
              className={view === targetView ? 'is-current' : undefined}
              aria-current={view === targetView ? 'page' : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        {view === 'round' && tournament.rounds.length > 1 && (
          <nav className="public-round-picker" aria-label={i18n.t('app.public.rounds')}>
            {tournament.rounds.map((item) => (
              <Link
                key={item.id}
                to={publicPath('round', item.id)}
                state={location.state}
                className={item.id === round?.id ? 'is-current' : undefined}
                aria-current={item.id === round?.id ? 'page' : undefined}
              >
                {i18n.t('app.common.round', { number: item.number })}
              </Link>
            ))}
          </nav>
        )}
        {view === 'round' &&
          (round ? (
            <section className="public-round">
              <header>
                <div className="public-round__heading">
                  <p>{i18n.t('app.common.round', { number: round.number })}</p>
                  <Badge>{round.status}</Badge>
                </div>
                <RoundTimer round={round} />
              </header>
              <div className="public-round__tables">
                {round.pods.map((pod) => (
                  <article
                    className={`public-table${tracksFirstBlood ? ' public-table--first-blood' : ''}`}
                    key={pod.id}
                  >
                    <h3>
                      {i18n.t('app.common.table', { number: pod.number })}
                      {podDuration(round, pod) !== undefined && (
                        <small className="public-table__time">
                          {i18n.t('app.tournament.finishedIn', {
                            time: formatDuration(podDuration(round, pod)!),
                          })}
                        </small>
                      )}
                    </h3>
                    <div>
                      {pod.playerIds.map((playerId) => {
                        const player = players.get(playerId);
                        const result = pod.results?.find((item) => item.playerId === playerId);
                        return (
                          <section key={playerId}>
                            <Avatar
                              name={player?.name ?? ''}
                              src={player?.avatarUrl}
                              className="public-table__avatar"
                            />
                            <strong>
                              {player && <ParticipantName player={player} />}
                              {playerId === youId && (
                                <span className="you-tag">{i18n.t('app.tournament.you')}</span>
                              )}
                            </strong>
                            {result ? (
                              <>
                                <b>
                                  {result.points} <small>{i18n.t('app.common.points')}</small>
                                </b>
                                {tracksKills && <em>{result.kills} ☠</em>}
                                {/* Solo quien hizo la primera sangre lleva el ícono, junto a las kills. */}
                                {tracksFirstBlood && result.firstBlood && (
                                  <Droplets
                                    role="img"
                                    className="public-table__first-blood"
                                    aria-label={i18n.t('app.common.firstBlood')}
                                  >
                                    <title>{i18n.t('app.common.firstBlood')}</title>
                                  </Droplets>
                                )}
                                <i
                                  className={`public-outcome public-outcome--${result.outcome ?? 'pending'}`}
                                >
                                  {outcomeLabel(result.outcome)}
                                </i>
                                {tournament.tracksWinMethod &&
                                  result.outcome === 'win' &&
                                  result.winMethod && <WinMethodTag method={result.winMethod} />}
                              </>
                            ) : (
                              <i className="public-outcome public-outcome--pending">
                                {i18n.t('app.common.noResults')}
                              </i>
                            )}
                          </section>
                        );
                      })}
                    </div>
                  </article>
                ))}
              </div>
            </section>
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
                <header className="public-podium__header">
                  <h2 id="public-standings-title">{i18n.t('app.public.standings')}</h2>
                  {tournament.isPublic && <ShareStandings tournament={tournament} rows={rows} />}
                </header>
                <WinnersPhoto tournament={tournament} />
                <StandingsPodium rows={rows} tracksKills={tracksKills} />
                <StandingsTable
                  rows={rows}
                  tracksKills={tracksKills}
                  tracksFirstBlood={tracksFirstBlood}
                  youId={youId}
                  className="public-podium__standings"
                />
              </section>
              <StandingsHelp tracksKills={tracksKills} />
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
      <ToastViewport />
    </main>
  );
}
