import type { ReactNode } from 'react';
import { PairFaces } from '@/components/tournament/PairFaces';
import { nameList } from '@/components/tournament/freeTablesCopy';
import { finishedTables } from '@/domain/freeTables';
import type { Round, Tournament } from '@/domain/types';
import i18n from '@/i18n';

/** Mesas libres ya jugadas, de la más reciente a la más antigua: quién ganó, dónde y contra quién. */
export function FinishedTables({
  tournament,
  action,
}: {
  tournament: Tournament;
  /** Lo que se puede hacer con cada mesa (por ejemplo, corregirla). */
  action?: (round: Round) => ReactNode;
}) {
  const tables = finishedTables(tournament);
  if (!tables.length) return null;
  const players = new Map(tournament.players.map((player) => [player.id, player]));
  const namesOf = (ids: string[]) =>
    nameList(ids.flatMap((id) => (players.has(id) ? [players.get(id)!.name] : [])));
  return (
    <section className="app-panel free-block">
      <h3>{i18n.t('app.freeTables.finishedTitle')}</h3>
      <ul className="free-done">
        {tables.map((round) => {
          const [pod] = round.pods;
          const winners = (pod.results ?? [])
            .filter((result) => result.outcome === 'win')
            .map((result) => result.playerId);
          // Con parejas fijas, las dos fotos; si no, la de la primera persona.
          const faces = (winners.length ? winners : pod.playerIds)
            .slice(0, tournament.fixedPairs ? 2 : 1)
            .flatMap((id) => players.get(id) ?? []);
          return (
            <li key={round.id}>
              <PairFaces
                players={faces}
                className={`player-slip__avatar${winners.length ? ' is-winner' : ''}`}
              />
              <span>
                <strong>
                  {winners.length
                    ? i18n.t('app.tournament.board.won', {
                        count: winners.length,
                        names: namesOf(winners),
                      })
                    : i18n.t('app.freeTables.draw')}
                </strong>
                <small>
                  {i18n.t('app.freeTables.tableWith', {
                    number: pod.number,
                    names: namesOf(pod.playerIds.filter((id) => !winners.includes(id))),
                  })}
                </small>
              </span>
              {action?.(round)}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
