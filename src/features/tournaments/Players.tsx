import { RefreshButton } from '@/components/ui/RefreshButton';
import { PlayerDeckTag } from '@/components/decks/PlayerDeckTag';
import { useParams, useSearchParams } from 'react-router-dom';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTournaments } from '@/state/TournamentContext';
import { supabaseConfigured } from '@/lib/supabase/client';
import { isInRound, type Tournament } from '@/domain/types';
import {
  BadgeCheck,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/feedback/Notice';
import { ConfirmModal } from '@/components/feedback/ConfirmModal';
import { Avatar } from '@/components/ui/Avatar';
import i18n from '@/i18n';

import { PairsBoard } from '@/features/tournaments/components/PairsBoard';
import { playerNames } from '@/components/tournament/playerNames';
import { partnerOf, randomPairs } from '@/domain/pairs';
import { newSeed } from '@/domain/seededRandom';
import { Current } from '@/features/tournaments/currentTournament';
import { DeletePlayerModal } from '@/features/tournaments/components/DeletePlayerModal';
import { InviteModal } from '@/features/tournaments/components/InviteModal';
import { field, primary } from '@/components/ui/classes';

export function Players() {
  const tournament = Current();
  const { id } = useParams();
  const texts = tournament.freeTables ? 'freeTables' : 'tournament';
  const {
    addPlayers,
    togglePlayer,
    removePlayer,
    renamePlayer,
    pairPlayers,
    separatePair,
    refreshTournaments,
  } = useTournaments();
  // Cada aviso lleva su propio id para que un mismo texto repetido vuelva a mostrar el toast.
  const [message, setMessageState] = useState({ text: '', id: 0 });
  const setMessage = (text: string) => setMessageState((current) => ({ text, id: current.id + 1 }));
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState('');
  // "Invitar jugadores" abre la entrada en una ventana; el panel llega con ?invitar.
  const [searchParams, setSearchParams] = useSearchParams();
  const [inviting, setInviting] = useState(searchParams.has('invitar'));
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Tournament['players'][number]>();
  const [playerToToggle, setPlayerToToggle] = useState<Tournament['players'][number]>();
  const [playerToDelete, setPlayerToDelete] = useState<Tournament['players'][number]>();
  const [refreshing, setRefreshing] = useState(false);
  const [recentlyAddedPlayerIds, setRecentlyAddedPlayerIds] = useState<string[]>([]);
  const addedPlayersTimer = useRef<number | undefined>(undefined);
  useEffect(
    () => () => {
      if (addedPlayersTimer.current) window.clearTimeout(addedPlayersTimer.current);
    },
    [],
  );
  function closeInvitation() {
    setInviting(false);
    // Sin ?invitar, recargar la página no vuelve a abrirla.
    setSearchParams(
      (params) => {
        params.delete('invitar');
        return params;
      },
      { replace: true },
    );
  }
  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = addPlayers(
      id!,
      String(new FormData(event.currentTarget).get('names')).split('\n'),
    );
    // Una línea mal escrita no agrega a nadie: se corrige ahí mismo, sin perder lo escrito.
    if (tournament.fixedPairs && result.error && !result.added) return setAddError(result.error);
    setMessage(
      result.error ??
        (result.added
          ? i18n.t('app.tournament.playersAdded', { count: result.added })
          : i18n.t('app.tournament.noPlayers')),
    );
    if (result.addedIds.length) {
      setRecentlyAddedPlayerIds(result.addedIds);
      if (addedPlayersTimer.current) window.clearTimeout(addedPlayersTimer.current);
      addedPlayersTimer.current = window.setTimeout(() => setRecentlyAddedPlayerIds([]), 360);
    }
    setAdding(false);
  }
  function edit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const result = renamePlayer(
      id!,
      editing.id,
      String(new FormData(event.currentTarget).get('name')),
    );
    setMessage(result ?? i18n.t('app.tournament.playerUpdated'));
    if (!result) setEditing(undefined);
  }
  async function refreshPlayers() {
    setRefreshing(true);
    await refreshTournaments();
    setRefreshing(false);
  }
  const pairOf = (player: Tournament['players'][number]) => {
    const partner = partnerOf(tournament, player.id);
    return partner && [player, partner];
  };
  const togglingPair = playerToToggle && pairOf(playerToToggle);
  function pair(pairs: [string, string][], done: string) {
    setMessage(pairPlayers(id!, pairs) ?? done);
  }
  function openAdd(open: boolean) {
    setAdding(open);
    setAddError('');
  }
  const normalizedSearch = search.trim().toLocaleLowerCase();
  const matches = (player: Tournament['players'][number]) =>
    player.name.toLocaleLowerCase().includes(normalizedSearch);
  const filteredPlayers = tournament.players.filter(matches);
  return (
    <section className="players-ledger">
      <header>
        {(!tournament.eventId || supabaseConfigured) && (
          <Button
            type="button"
            variant="outline"
            // En un torneo de evento no se agregan jugadores a mano: invitar es la acción principal.
            className={
              tournament.eventId && tournament.status !== 'finalizado'
                ? primary
                : 'app-button app-button--secondary'
            }
            // El título de la pantalla ya dice «Jugadores».
            aria-label={i18n.t('app.joinLink.title')}
            aria-haspopup="dialog"
            onClick={() => setInviting(true)}
          >
            <UserPlus size={16} aria-hidden />
            {i18n.t('app.joinLink.invite')}
          </Button>
        )}
        {!tournament.eventId && (
          <Button
            disabled={tournament.status === 'finalizado'}
            className={primary}
            aria-label={i18n.t('app.tournament.addPlayers')}
            onClick={() => openAdd(true)}
          >
            <Plus size={16} aria-hidden />
            {i18n.t('app.common.add')}
          </Button>
        )}
        <RefreshButton refreshing={refreshing} onClick={() => void refreshPlayers()} />
      </header>
      {tournament.eventId && (
        <p className="events-note">
          {i18n.t(supabaseConfigured ? 'app.events.accountOnly' : 'app.events.demo')}
        </p>
      )}
      {inviting && (!tournament.eventId || supabaseConfigured) && (
        <InviteModal tournament={tournament} onClose={closeInvitation} />
      )}
      <div className="players-ledger__sheet">
        {message.text && <Notice key={message.id}>{message.text}</Notice>}
        <div className="players-ledger__top">
          <label className="players-ledger__search">
            <span className="sr-only">{i18n.t('app.tournament.searchPlayers')}</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={i18n.t('app.tournament.searchPlayers')}
              className={field}
            />
          </label>
          <strong>
            {i18n.t('app.tournament.activeCount', {
              count: tournament.players.filter((player) => player.active).length,
            })}
          </strong>
        </div>
        {tournament.fixedPairs && filteredPlayers.length > 0 ? (
          <PairsBoard
            tournament={tournament}
            matches={matches}
            addedIds={recentlyAddedPlayerIds}
            onPair={(first, second) =>
              pair(
                [[first.id, second.id]],
                i18n.t('app.pairs.made', { names: playerNames([first, second]) }),
              )
            }
            onRandom={() => {
              const pairs = randomPairs(tournament, newSeed());
              pair(pairs, i18n.t('app.pairs.madeRandom', { count: pairs.length }));
            }}
            onSeparate={(both) =>
              setMessage(
                separatePair(id!, both[0].id) ??
                  i18n.t('app.pairs.separated', { names: playerNames(both) }),
              )
            }
            onEdit={setEditing}
            onToggle={setPlayerToToggle}
            onDelete={setPlayerToDelete}
          />
        ) : (
          <div className="players-ledger__list">
            {filteredPlayers.map((player) => (
              <article
                key={player.id}
                className={`player-slip ${player.active ? '' : 'is-withdrawn'} ${
                  recentlyAddedPlayerIds.includes(player.id) ? 'player-slip--added' : ''
                }`}
              >
                <Avatar name={player.name} src={player.avatarUrl} className="player-slip__avatar" />
                <div>
                  <strong>{player.name}</strong>
                  <PlayerDeckTag deck={player.deck} />
                  {player.profileId && (
                    <span
                      className="player-slip__verified"
                      role="img"
                      aria-label={i18n.t('app.tournament.verifiedParticipant')}
                      title={i18n.t('app.tournament.verifiedParticipant')}
                    >
                      <BadgeCheck size={16} aria-hidden />
                    </span>
                  )}
                  {!player.active && (
                    <span className="player-slip__status">{i18n.t('app.common.withdrawn')}</span>
                  )}
                </div>
                <ActionMenu
                  label={i18n.t('app.common.optionsFor', { name: player.name })}
                  className="app-button app-button--icon app-button--quiet"
                  actions={[
                    ...(player.profileId
                      ? []
                      : [
                          {
                            label: i18n.t('app.common.edit'),
                            icon: Pencil,
                            onSelect: () => setEditing(player),
                          },
                        ]),
                    {
                      label: i18n.t(
                        player.active ? 'app.tournament.retire' : 'app.tournament.activate',
                      ),
                      icon: player.active ? UserMinus : UserCheck,
                      onSelect: () => setPlayerToToggle(player),
                    },
                    {
                      label: i18n.t('app.common.delete'),
                      icon: Trash2,
                      danger: true,
                      onSelect: () => setPlayerToDelete(player),
                    },
                  ]}
                />
              </article>
            ))}
            {!filteredPlayers.length && (
              <div className="app-empty-state">
                <span>
                  <Users aria-hidden />
                </span>
                <p>
                  {search
                    ? i18n.t('app.tournament.noPlayersFound')
                    : i18n.t('app.tournament.noPlayers')}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
      {adding && (
        <Modal
          title={i18n.t('app.tournament.addPlayersTitle')}
          description={i18n.t(
            tournament.fixedPairs
              ? 'app.pairs.addDescription'
              : 'app.tournament.addPlayersDescription',
          )}
          onClose={() => openAdd(false)}
        >
          <form className="space-y-4" onSubmit={add}>
            <div>
              <textarea
                required
                name="names"
                className={field}
                rows={7}
                aria-label={i18n.t('app.tournament.addPlayersTitle')}
                aria-invalid={Boolean(addError)}
                aria-describedby={addError ? 'add-players-error' : undefined}
                onInput={() => setAddError('')}
                placeholder={i18n.t(
                  tournament.fixedPairs ? 'app.pairs.addPlaceholder' : 'app.tournament.playerNames',
                )}
              />
              {addError && (
                <p id="add-players-error" className="app-field-error">
                  {addError}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                className="app-button app-button--secondary"
                onClick={() => openAdd(false)}
              >
                {i18n.t('app.common.cancel')}
              </Button>
              <Button className={primary}>{i18n.t('app.tournament.addPlayers')}</Button>
            </div>
          </form>
        </Modal>
      )}
      {editing && (
        <Modal
          title={i18n.t('app.tournament.editPlayer')}
          description={i18n.t('app.tournament.updatePlayer')}
          onClose={() => setEditing(undefined)}
        >
          <form className="space-y-4" onSubmit={edit}>
            <label className="block text-sm">
              {i18n.t('app.common.name')}
              <input autoFocus required name="name" defaultValue={editing.name} className={field} />
            </label>
            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                className="app-button app-button--secondary"
                onClick={() => setEditing(undefined)}
              >
                {i18n.t('app.common.cancel')}
              </Button>
              <Button className={primary}>{i18n.t('app.common.save')}</Button>
            </div>
          </form>
        </Modal>
      )}
      {playerToToggle && (
        <ConfirmModal
          title={i18n.t(
            `app.${togglingPair ? 'pairs' : 'tournament'}.${playerToToggle.active ? 'retire' : 'activate'}`,
          )}
          description={
            togglingPair
              ? i18n.t(
                  `app.pairs.${playerToToggle.active ? 'retireDescription' : 'activateDescription'}`,
                  { names: playerNames(togglingPair) },
                )
              : playerToToggle.active
                ? i18n.t(`app.${texts}.retirePlayerDescription`, { name: playerToToggle.name })
                : i18n.t(`app.${texts}.activatePlayerDescription`, { name: playerToToggle.name })
          }
          confirmLabel={i18n.t(
            `app.${togglingPair ? 'pairs' : 'tournament'}.${playerToToggle.active ? 'retire' : 'activate'}`,
          )}
          onClose={() => setPlayerToToggle(undefined)}
          onConfirm={() => {
            togglePlayer(id!, playerToToggle.id);
            setPlayerToToggle(undefined);
          }}
        />
      )}
      {playerToDelete && (
        <DeletePlayerModal
          player={playerToDelete}
          inRound={isInRound(tournament, playerToDelete.id)}
          freeTables={tournament.freeTables}
          onClose={() => setPlayerToDelete(undefined)}
          onDelete={() => {
            const error = removePlayer(id!, playerToDelete.id);
            setMessage(error ?? i18n.t('app.tournament.playerDeleted'));
            setPlayerToDelete(undefined);
          }}
          onRetire={() => {
            togglePlayer(id!, playerToDelete.id);
            setMessage(i18n.t('app.tournament.playerRetired'));
            setPlayerToDelete(undefined);
          }}
        />
      )}
    </section>
  );
}
