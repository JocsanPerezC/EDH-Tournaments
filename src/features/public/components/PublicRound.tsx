import { useState } from 'react';
import { GalleryHorizontalEnd, List } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ParticipantName } from '@/components/player/PlayerLink';
import { PodBoard } from '@/components/tournament/PodBoard';
import { RoundTimer } from '@/components/tournament/RoundTimer';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/button';
import { SearchField } from '@/components/ui/FilterControls';
import { findTables } from '@/domain/findTable';
import { formatDuration, podDuration } from '@/domain/timing';
import type { Round, Tournament } from '@/domain/types';
import { setTableCardsSetting, useTableCards } from '@/lib/appearance/tableCards';

/** Las mesas de una ronda. Quien entró con su cuenta ve la suya primero; los demás la buscan. */
export function PublicRound({
  tournament,
  round,
  youId,
}: {
  tournament: Tournament;
  round: Round;
  youId?: string;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const cards = useTableCards();
  const otherView = t(cards ? 'app.tournament.viewAsList' : 'app.tournament.viewAsCards');
  const players = Object.fromEntries(tournament.players.map((player) => [player.id, player]));
  const names = Object.fromEntries(tournament.players.map((player) => [player.id, player.name]));
  const searching = query.trim().length > 1;
  const found = findTables(round, names, query);
  const mark = searching ? found.flatMap((table) => table.playerIds) : youId ? [youId] : [];
  const isMarked = (pod: Round['pods'][number]) => pod.playerIds.some((id) => mark.includes(id));
  const pods = [...round.pods.filter(isMarked), ...round.pods.filter((pod) => !isMarked(pod))];
  return (
    <section className="public-round">
      <header>
        <div className="public-round__heading">
          <p>{t('app.common.round', { number: round.number })}</p>
          <Badge>{round.status}</Badge>
        </div>
        <RoundTimer round={round} />
        <Button
          type="button"
          variant="outline"
          className="app-button app-button--secondary app-button--icon"
          aria-label={otherView}
          title={otherView}
          onClick={() => setTableCardsSetting(!cards)}
        >
          {cards ? (
            <List size={18} aria-hidden="true" />
          ) : (
            <GalleryHorizontalEnd size={18} aria-hidden="true" />
          )}
        </Button>
      </header>
      {round.pods.length > 1 && (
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
    </section>
  );
}
