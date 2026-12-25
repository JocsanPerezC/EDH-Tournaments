import { insertPlayers, persistPlayer, removeRemotePlayer } from '@/data/tournamentRepository';
import { normalizeName, uid, type Tournament } from '@/domain/types';
import i18n from '@/i18n';
import type { TournamentActionsContext, TournamentStore } from '@/state/tournamentStore';

/** Jugadores de un torneo: agregar, renombrar, activar y quitar. */
export function playerActions({
  current: allTournaments,
  mutate,
}: TournamentActionsContext): Pick<
  TournamentStore,
  'addPlayers' | 'renamePlayer' | 'togglePlayer' | 'removePlayer'
> {
  return {
    addPlayers(id, names) {
      let duplicate: string | undefined;
      let error: string | undefined;
      const created: Tournament['players'] = [];
      const current = allTournaments().find((t) => t.id === id);
      if (!current) return { added: 0, addedIds: [] };
      if (current.eventId)
        return { added: 0, addedIds: [], error: i18n.t('app.events.accountOnly') };
      // Se decide con el estado actual: lo que se devuelve es lo que se agrega.
      const known = new Set(current.players.map((p) => normalizeName(p.name)));
      for (const raw of names) {
        const name = raw.trim();
        if (!name) continue;
        if (known.has(normalizeName(name))) {
          duplicate ??= name;
          continue;
        }
        if (current.players.length + created.length >= current.maxPlayers) {
          error = i18n.t('app.tournament.errors.playerLimit', { count: current.maxPlayers });
          break;
        }
        known.add(normalizeName(name));
        created.push({
          id: uid(),
          name,
          active: true,
          tieBreaker: current.players.length + created.length + 1,
        });
      }
      if (created.length)
        mutate(
          id,
          (t) => {
            t.players.push(...created);
          },
          (t) => insertPlayers(t.id, created),
        );
      return {
        added: created.length,
        addedIds: created.map((player) => player.id),
        duplicate,
        error,
      };
    },
    renamePlayer(id, playerId, name) {
      const clean = name.trim();
      if (!clean) return i18n.t('app.tournament.errors.nameRequired');
      const current = allTournaments().find((t) => t.id === id);
      const player = current?.players.find((p) => p.id === playerId);
      if (player?.profileId) return i18n.t('app.tournament.linkedPlayerNameManaged');
      if (
        current?.players.some(
          (p) => p.id !== playerId && normalizeName(p.name) === normalizeName(clean),
        )
      )
        return i18n.t('app.tournament.errors.nameTaken');
      mutate(
        id,
        (t) => {
          const player = t.players.find((p) => p.id === playerId);
          if (player) player.name = clean;
        },
        (t) => persistPlayer(t.players.find((p) => p.id === playerId)!),
      );
      return undefined;
    },
    togglePlayer(id, playerId) {
      mutate(
        id,
        (t) => {
          const player = t.players.find((p) => p.id === playerId);
          if (player) player.active = !player.active;
        },
        (t) => persistPlayer(t.players.find((p) => p.id === playerId)!),
      );
    },
    removePlayer(id, playerId) {
      const t = allTournaments().find((item) => item.id === id);
      if (t?.rounds.some((round) => round.pods.some((pod) => pod.playerIds.includes(playerId))))
        return i18n.t('app.tournament.errors.playerPlayed');
      mutate(
        id,
        (t) => {
          t.players = t.players.filter((p) => p.id !== playerId);
        },
        () => removeRemotePlayer(playerId),
      );
      return undefined;
    },
  };
}
