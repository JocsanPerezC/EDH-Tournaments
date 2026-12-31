import {
  insertPlayers,
  persistActive,
  persistPairs,
  persistPlayer,
  removeRemotePlayer,
} from '@/data/tournamentRepository';
import { canSeparate, pairLineNames, partnerOf } from '@/domain/pairs';
import { isInRound, normalizeName, uid, type Tournament } from '@/domain/types';
import i18n from '@/i18n';
import type { TournamentActionsContext, TournamentStore } from '@/state/tournamentStore';

/** Jugadores de un torneo: agregar, renombrar, activar y quitar. */
export function playerActions({
  current: allTournaments,
  mutate,
}: TournamentActionsContext): Pick<
  TournamentStore,
  'addPlayers' | 'renamePlayer' | 'togglePlayer' | 'removePlayer' | 'pairPlayers' | 'separatePair'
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
      // Con parejas fijas, cada línea «A + B» son dos personas que juegan juntas.
      const lines = current.fixedPairs ? names.map(pairLineNames) : names.map((name) => [name]);
      const crowded = lines.find((line) => line.length > 2);
      if (crowded)
        return {
          added: 0,
          addedIds: [],
          error: i18n.t('app.pairs.errors.line', { line: crowded.join(' + ') }),
        };
      const pairs = lines.filter((line) => line.length === 2);
      for (const raw of lines.flat()) {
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
      // Quien ya estaba inscrito sin pareja también se puede emparejar así.
      const joined: Tournament['players'] = [];
      const waiting = [
        ...created,
        ...current.players.filter((p) => p.active && !partnerOf(current, p.id)),
      ];
      for (const [first, second] of pairs) {
        const pair = [first, second].map((name) =>
          waiting.find((p) => normalizeName(p.name) === normalizeName(name)),
        );
        if (!pair[0] || !pair[1] || pair[0] === pair[1]) continue;
        const pairId = uid();
        for (const player of pair as Tournament['players']) {
          waiting.splice(waiting.indexOf(player), 1);
          if (created.includes(player)) player.pairId = pairId;
          else joined.push({ ...player, pairId });
        }
      }
      if (created.length || joined.length)
        mutate(
          id,
          (t) => {
            for (const { id: playerId, pairId } of joined)
              t.players.find((p) => p.id === playerId)!.pairId = pairId;
            t.players.push(...created);
          },
          async (t) => {
            await insertPlayers(t.id, created);
            if (joined.length) await persistPairs(t.id, joined);
          },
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
          if (!player) return;
          player.active = !player.active;
          // La pareja se retira o vuelve completa.
          const partner = partnerOf(t, playerId);
          if (partner) partner.active = player.active;
        },
        (t) => {
          const partner = partnerOf(t, playerId);
          return persistActive([
            t.players.find((p) => p.id === playerId)!,
            ...(partner ? [partner] : []),
          ]);
        },
      );
    },
    removePlayer(id, playerId) {
      const t = allTournaments().find((item) => item.id === id);
      if (t && isInRound(t, playerId)) return i18n.t('app.tournament.errors.playerPlayed');
      mutate(
        id,
        (t) => {
          t.players = t.players.filter((p) => p.id !== playerId);
        },
        () => removeRemotePlayer(playerId),
      );
      return undefined;
    },
    pairPlayers(id, pairs) {
      const current = allTournaments().find((item) => item.id === id);
      if (!current?.fixedPairs || !pairs.length) return undefined;
      const chosen = pairs.flat();
      // Quien deja a su pareja la deja libre también.
      const left = chosen.flatMap((playerId) => {
        const partner = partnerOf(current, playerId);
        return partner && !chosen.includes(partner.id) ? [partner.id] : [];
      });
      if (
        chosen.some((playerId) => partnerOf(current, playerId) && !canSeparate(current, playerId))
      )
        return i18n.t('app.pairs.errors.played');
      const pairIds = new Map(
        pairs.flatMap((pair) => {
          const pairId = uid();
          return pair.map((playerId) => [playerId, pairId] as const);
        }),
      );
      const changed = [...chosen, ...left];
      mutate(
        id,
        (t) => {
          for (const player of t.players)
            if (changed.includes(player.id)) player.pairId = pairIds.get(player.id);
        },
        (t) =>
          persistPairs(
            t.id,
            t.players.filter((player) => changed.includes(player.id)),
          ),
      );
      return undefined;
    },
    separatePair(id, playerId) {
      const current = allTournaments().find((item) => item.id === id);
      const partner = current && partnerOf(current, playerId);
      if (!current || !partner) return undefined;
      if (!canSeparate(current, playerId)) return i18n.t('app.pairs.errors.played');
      const both = [playerId, partner.id];
      mutate(
        id,
        (t) => {
          for (const player of t.players) if (both.includes(player.id)) player.pairId = undefined;
        },
        (t) =>
          persistPairs(
            t.id,
            t.players.filter((player) => both.includes(player.id)),
          ),
      );
      return undefined;
    },
  };
}
