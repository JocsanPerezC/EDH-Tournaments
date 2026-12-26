import { PlayerDeckTag } from '@/components/decks/PlayerDeckTag';
import { useParams, useSearchParams } from 'react-router-dom';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTournaments } from '@/state/TournamentContext';
import { supabaseConfigured } from '@/lib/supabase/client';
import type { Tournament } from '@/domain/types';
import {
  BadgeCheck,
  Pencil,
  Plus,
  RefreshCw,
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

import { Current } from '@/features/tournaments/currentTournament';
import { TournamentJoinLink } from '@/features/tournaments/components/TournamentJoinLink';
import { field, primary } from '@/components/ui/classes';

export function Players() {
  const tournament = Current();
  const { id } = useParams();
  const { addPlayers, togglePlayer, removePlayer, renamePlayer, refreshTournaments } =
    useTournaments();
  // Cada aviso lleva su propio id para que un mismo texto repetido vuelva a mostrar el toast.
  const [message, setMessageState] = useState({ text: '', id: 0 });
  const setMessage = (text: string) => setMessageState((current) => ({ text, id: current.id + 1 }));
  const [adding, setAdding] = useState(false);
  // "Invitar jugadores" despliega la invitación arriba de la lista; el panel llega con ?invitar.
  const [searchParams] = useSearchParams();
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
  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = addPlayers(
      id!,
      String(new FormData(event.currentTarget).get('names')).split('\n'),
    );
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
  const normalizedSearch = search.trim().toLocaleLowerCase();
  const filteredPlayers = tournament.players.filter((player) =>
    player.name.toLocaleLowerCase().includes(normalizedSearch),
  );
  return (
    <section className="players-ledger">
      <header>
        <div>
          <p>
            {i18n.t('app.tournament.activeCount', {
              count: tournament.players.filter((player) => player.active).length,
            })}
          </p>
          <div className="flex items-center gap-1">
            <h2>{i18n.t('app.tournament.players')}</h2>
            <Button
              type="button"
              variant="outline"
              className="app-button app-button--icon app-button--quiet"
              aria-label={i18n.t('app.tournament.refreshPlayers')}
              title={i18n.t('app.tournament.refreshPlayers')}
              aria-busy={refreshing}
              disabled={refreshing}
              onClick={() => void refreshPlayers()}
            >
              <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} aria-hidden />
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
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
              aria-expanded={inviting}
              aria-controls="tournament-invitation"
              onClick={() => setInviting((open) => !open)}
            >
              <UserPlus size={16} aria-hidden />
              {i18n.t('app.joinLink.title')}
            </Button>
          )}
          {!tournament.eventId && (
            <Button
              disabled={tournament.status === 'finalizado'}
              className={primary}
              onClick={() => setAdding(true)}
            >
              <Plus size={16} aria-hidden />
              {i18n.t('app.tournament.addPlayers')}
            </Button>
          )}
        </div>
      </header>
      {tournament.eventId && (
        <p className="events-note">
          {i18n.t(supabaseConfigured ? 'app.events.accountOnly' : 'app.events.demo')}
        </p>
      )}
      {inviting && (!tournament.eventId || supabaseConfigured) && (
        <TournamentJoinLink
          id="tournament-invitation"
          tournamentId={tournament.id}
          className="players-ledger__invitation"
        />
      )}
      <div className="players-ledger__sheet">
        {message.text && <Notice key={message.id}>{message.text}</Notice>}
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
      </div>
      {adding && (
        <Modal
          title={i18n.t('app.tournament.addPlayersTitle')}
          description={i18n.t('app.tournament.addPlayersDescription')}
          onClose={() => setAdding(false)}
        >
          <form className="space-y-4" onSubmit={add}>
            <textarea
              required
              name="names"
              className={field}
              rows={7}
              placeholder={i18n.t('app.tournament.playerNames')}
            />
            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                className="app-button app-button--secondary"
                onClick={() => setAdding(false)}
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
          title={
            playerToToggle.active
              ? i18n.t('app.tournament.retire')
              : i18n.t('app.tournament.activate')
          }
          description={
            playerToToggle.active
              ? i18n.t('app.tournament.retirePlayerDescription', { name: playerToToggle.name })
              : i18n.t('app.tournament.activatePlayerDescription', { name: playerToToggle.name })
          }
          confirmLabel={
            playerToToggle.active
              ? i18n.t('app.tournament.retire')
              : i18n.t('app.tournament.activate')
          }
          onClose={() => setPlayerToToggle(undefined)}
          onConfirm={() => {
            togglePlayer(id!, playerToToggle.id);
            setPlayerToToggle(undefined);
          }}
        />
      )}
      {playerToDelete && (
        <ConfirmModal
          title={i18n.t('app.tournament.deletePlayer')}
          description={i18n.t('app.tournament.deletePlayerDescription', {
            name: playerToDelete.name,
          })}
          confirmLabel={i18n.t('app.common.delete')}
          destructive
          onClose={() => setPlayerToDelete(undefined)}
          onConfirm={() => {
            const error = removePlayer(id!, playerToDelete.id);
            setMessage(error ?? i18n.t('app.tournament.playerDeleted'));
            setPlayerToDelete(undefined);
          }}
        />
      )}
    </section>
  );
}
