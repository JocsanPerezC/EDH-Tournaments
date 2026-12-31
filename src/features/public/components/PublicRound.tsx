import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ParticipantName } from '@/components/player/PlayerLink';
import { PodBoard } from '@/components/tournament/PodBoard';
import { RoundTimer } from '@/components/tournament/RoundTimer';
import { SearchField } from '@/components/ui/FilterControls';
import { RestingPair } from '@/components/tournament/RestingPair';
import { findTables } from '@/domain/findTable';
import { playedPods, restingPlayers } from '@/domain/pairs';
import { formatDuration, podDuration } from '@/domain/timing';
import type { Round, Tournament } from '@/domain/types';

/** Las mesas de una ronda. Quien entró con su cuenta ve la suya primero; los demás la buscan. */
export function PublicRound({
  tournament,
  round,
  youId,
  title,
  clockOf,
}: {
  tournament: Tournament;
  round: Round;
  youId?: string;
  /** Cómo se llama lo que se ve; por defecto, el número de ronda. */
  title?: string;
  /** Mesas libres: la ronda de cada mesa, para mostrar su propio reloj. */
  clockOf?: (podId: string) => Round | undefined;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const players = Object.fromEntries(tournament.players.map((player) => [player.id, player]));
  const names = Object.fromEntries(tournament.players.map((player) => [player.id, player.name]));
  const searching = query.trim().length > 1;
  // Quien descansa no tiene mesa que buscar: sale aparte.
  const tables = playedPods(tournament, round.pods);
  const resting = restingPlayers(tournament, round);
  const found = findTables({ pods: tables }, names, query);
  const mark = searching ? found.flatMap((table) => table.playerIds) : youId ? [youId] : [];
  const isMarked = (pod: Round['pods'][number]) => pod.playerIds.some((id) => mark.includes(id));
  const pods = [...tables.filter(isMarked), ...tables.filter((pod) => !isMarked(pod))];
  const youRest = resting.some((player) => player.id === youId);
  return (
    <section className="public-round">
      <h2 className="sr-only">{title ?? t('app.common.round', { number: round.number })}</h2>
      {youRest && <RestingPair players={resting} />}
      {tables.length > 1 && (
        <div className="public-round__find">
          <SearchField value={query} onChange={setQuery} label={t('app.public.findTable')} />
          <p role="status">
            {searching &&
              (found.length
                ? found
                    .flatMap(({ pod, playerIds }) =>
                      playerIds.map((id) =>
                        t('app.public.foundTable', { name: names[id], number: pod.number }),
                      ),
                    )
                    .slice(0, 4)
                    .join(' · ')
                : t('app.public.notFound'))}
          </p>
        </div>
      )}
      <div className="public-round__tables">
        {pods.map((pod) => {
          const duration = podDuration(round, pod);
          const clock = clockOf?.(pod.id);
          return (
            <article
              key={pod.id}
              className={`public-table${isMarked(pod) ? ' is-marked' : ''}${
                searching && found.length && !isMarked(pod) ? ' is-other' : ''
              }`}
            >
              <h3>
                {t('app.common.table', { number: pod.number })}
                {duration !== undefined && (
                  <small className="public-table__time">
                    {t('app.tournament.finishedIn', { time: formatDuration(duration) })}
                  </small>
                )}
                {clock && (
                  <RoundTimer round={clock} compact label={t('app.tournament.tableTime')} />
                )}
              </h3>
              <PodBoard
                pod={pod}
                names={names}
                players={players}
                tracksKills={tournament.tracksKills !== false}
                tracksFirstBlood={tournament.tracksFirstBlood === true}
                showWinMethod={tournament.tracksWinMethod === true}
                mark={mark}
                pending={
                  round.status === 'activa' && !pod.results?.length
                    ? t('app.public.playing')
                    : undefined
                }
                renderName={(id) => (
                  <>
                    {players[id] && <ParticipantName player={players[id]} />}
                    {id === youId && <span className="you-tag">{t('app.tournament.you')}</span>}
                  </>
                )}
              />
            </article>
          );
        })}
      </div>
      {!youRest && <RestingPair players={resting} />}
    </section>
  );
}
