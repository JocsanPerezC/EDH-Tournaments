import { useState } from 'react';
import { BadgeCheck, Pencil, Shuffle, Trash2, Unlink, UserCheck, UserMinus } from 'lucide-react';
import { PlayerDeckTag } from '@/components/decks/PlayerDeckTag';
import { PairFaces } from '@/components/tournament/PairFaces';
import { playerNames } from '@/components/tournament/playerNames';
import { ActionMenu, type MenuAction } from '@/components/ui/ActionMenu';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/button';
import {
  canSeparate,
  isActivePair,
  pairsOf,
  partnerOf,
  unpairedPlayers,
  type Pair,
} from '@/domain/pairs';
import type { Player, Tournament } from '@/domain/types';
import i18n from '@/i18n';

/**
 * Los jugadores de un torneo con parejas fijas: arriba quienes no tienen pareja, que se arman
 * tocando a dos personas, y debajo las parejas.
 */
export function PairsBoard({
  tournament,
  matches,
  addedIds,
  onPair,
  onRandom,
  onSeparate,
  onEdit,
  onToggle,
  onDelete,
}: {
  tournament: Tournament;
  /** Si esa persona sale en la búsqueda. */
  matches: (player: Player) => boolean;
  addedIds: string[];
  onPair: (first: Player, second: Player) => void;
  onRandom: () => void;
  onSeparate: (pair: Pair) => void;
  onEdit: (player: Player) => void;
  /** Retira o activa a la persona, con su pareja si tiene. */
  onToggle: (player: Player) => void;
  onDelete: (player: Player) => void;
}) {
  const [chosenId, setChosenId] = useState<string>();
  const finished = tournament.status === 'finalizado';
  const everyone = unpairedPlayers(tournament);
  const alone = everyone.filter(matches);
  const chosen = everyone.find((player) => player.id === chosenId);
  const pairs = pairsOf(tournament).filter((pair) => pair.some(matches));
  const gone = tournament.players.filter(
    (player) => !player.active && !partnerOf(tournament, player.id) && matches(player),
  );
  const tap = (player: Player) => {
    if (chosen && chosen.id !== player.id) {
      onPair(chosen, player);
      setChosenId(undefined);
    } else setChosenId(chosen ? undefined : player.id);
  };
  const edit = (player: Player, label: string): MenuAction[] =>
    player.profileId ? [] : [{ label, icon: Pencil, onSelect: () => onEdit(player) }];
  const personActions = (player: Player): MenuAction[] => [
    ...edit(player, i18n.t('app.common.edit')),
    {
      label: i18n.t(player.active ? 'app.tournament.retire' : 'app.tournament.activate'),
      icon: player.active ? UserMinus : UserCheck,
      onSelect: () => onToggle(player),
    },
    {
      label: i18n.t('app.common.delete'),
      icon: Trash2,
      danger: true,
      onSelect: () => onDelete(player),
    },
  ];
  const pairActions = (pair: Pair): MenuAction[] => [
    ...pair.flatMap((player) => edit(player, i18n.t('app.pairs.editName', { name: player.name }))),
    ...(canSeparate(tournament, pair[0].id)
      ? [
          {
            label: i18n.t('app.pairs.separate'),
            icon: Unlink,
            onSelect: () => onSeparate(pair),
          },
        ]
      : []),
    {
      label: i18n.t(isActivePair(pair) ? 'app.pairs.retire' : 'app.pairs.activate'),
      icon: isActivePair(pair) ? UserMinus : UserCheck,
      onSelect: () => onToggle(pair[0]),
    },
  ];
  return (
    <div className="pairs-board">
      {alone.length > 0 && (
        <section aria-labelledby="pairs-alone-title">
          <div className="pairs-board__title">
            <h2 id="pairs-alone-title">
              {i18n.t('app.pairs.unpaired', { count: everyone.length })}
            </h2>
            {everyone.length > 1 && !finished && (
              <Button
                type="button"
                variant="outline"
                className="app-button app-button--secondary"
                onClick={() => {
                  setChosenId(undefined);
                  onRandom();
                }}
              >
                <Shuffle size={16} aria-hidden />
                {i18n.t('app.pairs.random')}
              </Button>
            )}
          </div>
          <div className="pairs-board__question">
            <p role="status">
              {everyone.length < 2
                ? i18n.t('app.pairs.alone', { name: everyone[0].name })
                : chosen
                  ? i18n.t('app.pairs.pickPartner', { name: chosen.name })
                  : i18n.t('app.pairs.pick')}
            </p>
            {chosen && (
              <ActionMenu
                label={i18n.t('app.common.optionsFor', { name: chosen.name })}
                className="app-button app-button--icon app-button--quiet"
                actions={personActions(chosen)}
              />
            )}
          </div>
          <div className="pairs-board__alone">
            {alone.map((player) => (
              <button
                key={player.id}
                type="button"
                disabled={finished}
                aria-pressed={player.id === chosenId}
                className={addedIds.includes(player.id) ? 'player-slip--added' : undefined}
                onClick={() => tap(player)}
              >
                <Avatar name={player.name} src={player.avatarUrl} className="player-slip__avatar" />
                <span>{player.name}</span>
                {player.profileId && (
                  <BadgeCheck
                    size={16}
                    role="img"
                    aria-label={i18n.t('app.tournament.verifiedParticipant')}
                  />
                )}
              </button>
            ))}
          </div>
        </section>
      )}
      <section aria-labelledby="pairs-title">
        <h2 id="pairs-title">{i18n.t('app.pairs.count', { count: pairs.length })}</h2>
        {pairs.length ? (
          <div className="players-ledger__list">
            {pairs.map((pair) => {
              const names = playerNames(pair);
              return (
                <article
                  key={pair[0].id}
                  className={`player-slip${isActivePair(pair) ? '' : ' is-withdrawn'}${
                    pair.some((player) => addedIds.includes(player.id)) ? ' player-slip--added' : ''
                  }`}
                >
                  <PairFaces players={pair} className="player-slip__avatar" />
                  <div>
                    <strong>{names}</strong>
                    {pair.map((player) => (
                      <PlayerDeckTag key={player.id} deck={player.deck} />
                    ))}
                    {!isActivePair(pair) && (
                      <span className="player-slip__status">{i18n.t('app.common.withdrawn')}</span>
                    )}
                  </div>
                  <ActionMenu
                    label={i18n.t('app.common.optionsFor', { name: names })}
                    className="app-button app-button--icon app-button--quiet"
                    actions={pairActions(pair)}
                  />
                </article>
              );
            })}
          </div>
        ) : (
          <p className="pairs-board__empty">{i18n.t('app.pairs.noPairs')}</p>
        )}
      </section>
      {gone.length > 0 && (
        <section aria-labelledby="pairs-gone-title">
          <h2 id="pairs-gone-title">{i18n.t('app.pairs.withdrawn', { count: gone.length })}</h2>
          <div className="players-ledger__list">
            {gone.map((player) => (
              <article key={player.id} className="player-slip is-withdrawn">
                <Avatar name={player.name} src={player.avatarUrl} className="player-slip__avatar" />
                <div>
                  <strong>{player.name}</strong>
                </div>
                <ActionMenu
                  label={i18n.t('app.common.optionsFor', { name: player.name })}
                  className="app-button app-button--icon app-button--quiet"
                  actions={personActions(player)}
                />
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
