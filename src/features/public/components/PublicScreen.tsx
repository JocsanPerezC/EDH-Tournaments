import { useEffect, useEffectEvent, useState, type CSSProperties } from 'react';
import { Maximize, Minimize, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { CardArt } from '@/components/decks/CardArt';
import { playerNames } from '@/components/tournament/playerNames';
import { PodBoard } from '@/components/tournament/PodBoard';
import { RoundTimer } from '@/components/tournament/RoundTimer';
import { playerCommander } from '@/domain/commanders';
import { playingTables } from '@/domain/freeTables';
import { playedPods, restingPlayers, standingPlayers } from '@/domain/pairs';
import { standings } from '@/domain/scoring';
import type { Tournament } from '@/domain/types';
import { canCloseTab } from '@/lib/appTab';
import { useFullscreen, useWakeLock } from '@/lib/screen';

const TABLES_PER_PAGE = 4;
const PLAYERS_PER_PAGE = 8;
/** Cuánto se queda cada grupo de mesas antes de pasar al siguiente. */
const PAGE_MS = 12_000;
/** Lo que tarda en irse un grupo; coincide con `is-leaving` en screen.css. */
const LEAVE_MS = 480;
/** Nadie toca el televisor: a diferencia del resto de la vista pública, se actualiza sola. */
const REFRESH_MS = 30_000;

/** Su lugar en el grupo: las mesas y las filas entran una detrás de otra. */
const order = (index: number) => ({ '--order': index }) as CSSProperties;

/** El torneo para el televisor o el proyector de la tienda: mesas, tiempo y clasificación. */
export function PublicScreen({
  tournament,
  closeTo,
  onRefresh,
}: {
  tournament: Tournament;
  closeTo: string;
  onRefresh: () => void;
}) {
  const { t } = useTranslation();
  const fullscreen = useFullscreen();
  // `default` es la primera página de la pestaña: se abrió solo para esto.
  const ownTab = useLocation().key === 'default' && canCloseTab();
  useWakeLock();
  const [turn, setTurn] = useState(0);
  const [leaving, setLeaving] = useState(false);
  // En mesas libres no hay una ronda que mostrar, sino las mesas que se están jugando.
  const playing = tournament.freeTables ? playingTables(tournament) : undefined;
  const round = playing ? undefined : tournament.rounds.at(-1);
  const pods = playing
    ? playing.flatMap((item) => item.pods)
    : playedPods(tournament, round?.pods ?? []);
  const resting = round ? restingPlayers(tournament, round) : [];
  const rows = standings(tournament);
  const pages = Math.max(1, Math.ceil(pods.length / TABLES_PER_PAGE));
  const rankPages = Math.max(1, Math.ceil(rows.length / PLAYERS_PER_PAGE));
  const page = turn % pages;
  const rankPage = turn % rankPages;
  const rotates = pages > 1 || rankPages > 1;
  const finished = tournament.status === 'finalizado';
  const players = Object.fromEntries(tournament.players.map((player) => [player.id, player]));
  const names = Object.fromEntries(tournament.players.map((player) => [player.id, player.name]));
  const shown = pods.slice(page * TABLES_PER_PAGE, (page + 1) * TABLES_PER_PAGE);
  const ranked = rows.slice(rankPage * PLAYERS_PER_PAGE, (rankPage + 1) * PLAYERS_PER_PAGE);

  useEffect(() => {
    if (!rotates) return;
    let swap: number | undefined;
    const timer = window.setInterval(() => {
      setLeaving(true);
      swap = window.setTimeout(() => {
        setTurn((current) => current + 1);
        setLeaving(false);
      }, LEAVE_MS);
    }, PAGE_MS);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(swap);
      setLeaving(false);
    };
  }, [rotates]);

  const refresh = useEffectEvent(onRefresh);
  useEffect(() => {
    if (finished) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) refresh();
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [finished]);

  return (
    <main className="public-screen">
      <div className="public-screen__stage">
        <header>
          <h1>{tournament.name}</h1>
          {round && (
            <p>
              {t('app.playerDashboard.progress', {
                current: round.number,
                total: tournament.plannedRounds,
              })}
            </p>
          )}
          {resting.length > 0 && <p>{t('app.pairs.resting', { names: playerNames(resting) })}</p>}
          {playing && <p>{t('app.freeTables.playing', { count: playing.length })}</p>}
          {round && <RoundTimer round={round} />}
          <nav>
            {fullscreen.supported && (
              <button
                type="button"
                aria-label={t(
                  fullscreen.active ? 'app.counter.exitFullscreen' : 'app.counter.fullscreen',
                )}
                title={t(
                  fullscreen.active ? 'app.counter.exitFullscreen' : 'app.counter.fullscreen',
                )}
                onClick={() => void fullscreen.toggle()}
              >
                {fullscreen.active ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
              </button>
            )}
            {ownTab ? (
              <button
                type="button"
                aria-label={t('app.public.closeTab')}
                title={t('app.public.closeTab')}
                onClick={() => window.close()}
              >
                <X aria-hidden />
              </button>
            ) : (
              <Link
                to={closeTo}
                aria-label={t('app.public.screenClose')}
                title={t('app.public.screenClose')}
              >
                <X aria-hidden />
              </Link>
            )}
          </nav>
        </header>
        <div className="public-screen__body">
          {shown.length ? (
            // Con otra clave, el grupo nuevo se monta de cero y vuelve a repartir sus cartas.
            <div
              key={`${round?.id}-${page}`}
              className={`public-screen__tables${leaving && pages > 1 ? ' is-leaving' : ''}`}
              data-count={shown.length}
            >
              {shown.map((pod, index) => (
                <article key={pod.id} style={order(index)}>
                  <h2>
                    <span className="sr-only">{t('app.common.table', { number: pod.number })}</span>
                    <span aria-hidden="true">{pod.number}</span>
                  </h2>
                  <PodBoard
                    pod={pod}
                    names={names}
                    players={players}
                    tracksKills={tournament.tracksKills !== false}
                    tracksFirstBlood={tournament.tracksFirstBlood === true}
                    alwaysCards
                    showWinMethod={tournament.tracksWinMethod === true}
                    pending={
                      (playing || round?.status === 'activa') && !pod.results?.length
                        ? t('app.public.playing')
                        : undefined
                    }
                  />
                </article>
              ))}
            </div>
          ) : (
            <p className="public-screen__empty">
              {t(
                !playing
                  ? 'app.public.firstRound'
                  : tournament.rounds.length
                    ? 'app.freeTables.noneOpen'
                    : 'app.freeTables.publicEmpty',
              )}
            </p>
          )}
          {ranked.length > 0 && (
            <section className="public-screen__ranking" aria-labelledby="screen-standings">
              <h2 id="screen-standings">{t('app.public.standings')}</h2>
              <ol key={rankPage} className={leaving && rankPages > 1 ? 'is-leaving' : undefined}>
                {ranked.map((row, index) => (
                  <li key={row.player.id} style={order(index)}>
                    <b>{row.rank}</b>
                    <CardArt image={playerCommander(row.player)?.image} />
                    <span className="public-screen__player">
                      {playerNames(standingPlayers(row))}
                    </span>
                    <strong>{t('app.common.pointsShort', { count: row.points })}</strong>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
        {pages > 1 && (
          <footer>
            <p>{t('app.public.screenPage', { page: page + 1, total: pages })}</p>
          </footer>
        )}
      </div>
    </main>
  );
}
