import {
  deleteRemoteTournament,
  insertPlayers,
  insertTournament,
  persistTournament,
  setTournamentImage,
  setWinnersImage,
} from '@/data/tournamentRepository';
import { removeDemoEdition } from '@/data/demoEvents';
import { FREE_TABLES_ROUNDS } from '@/domain/freeTables';
import { DEFAULT_FORMAT } from '@/domain/formats';
import { maxTournamentsPerOrganizer } from '@/domain/tournamentLimits';
import { cleanTieBreakers, isDefaultTieBreakers } from '@/domain/tieBreakers';
import { cleanRuleTags } from '@/domain/tournamentRules';
import { uid, type Tournament } from '@/domain/types';
import { enabledWinMethods } from '@/domain/winMethods';
import i18n from '@/i18n';
import { errorMessage } from '@/lib/errorMessage';
import { supabaseConfigured } from '@/lib/supabase/client';
import { tournamentLimitMessage } from '@/state/tournamentMessages';
import type { TournamentActionsContext, TournamentStore } from '@/state/tournamentStore';

/** Crear, cambiar y borrar torneos. */
export function tournamentActions(
  {
    current: allTournaments,
    setTournaments,
    mutate,
    run,
    setRemoteError,
  }: TournamentActionsContext,
  ownerId?: string,
): Pick<
  TournamentStore,
  | 'createTournament'
  | 'updateTournament'
  | 'setTournamentImage'
  | 'setWinnersImage'
  | 'removeTournament'
> {
  return {
    async createTournament(input) {
      const tournamentOwnerId = ownerId ?? 'local-organizer';
      if (
        allTournaments().filter((item) => item.ownerId === tournamentOwnerId && !item.eventId)
          .length >= maxTournamentsPerOrganizer
      )
        throw new Error(tournamentLimitMessage());
      const t: Tournament = {
        id: uid(),
        ownerId: tournamentOwnerId,
        ...(input.venueId ? { venueId: input.venueId } : {}),
        name: input.name.trim(),
        format: input.format.trim() || DEFAULT_FORMAT,
        information: '',
        plannedRounds: input.freeTables ? FREE_TABLES_ROUNDS : input.plannedRounds,
        ...(input.freeTables ? { freeTables: true } : {}),
        ...(input.fixedPairs && !input.freeTables ? { fixedPairs: true } : {}),
        isPublic: true,
        // Privado es el valor de la base: solo se envía si se publicó en Explorar.
        ...(input.isListed ? { isListed: true } : {}),
        maxPlayers: input.maxPlayers ?? 32,
        maxTables: input.maxTables ?? 8,
        tracksKills: input.tracksKills ?? true,
        tracksFirstBlood: input.tracksFirstBlood ?? false,
        // Solo se guarda encendida: apagada coincide con el default de la base y así crear
        // torneos no depende de que la migración de forma de victoria esté aplicada.
        ...(input.tracksWinMethod
          ? { tracksWinMethod: true, winMethods: enabledWinMethods(input.winMethods) }
          : {}),
        // Lo mismo con el bracket y las etiquetas: solo si se eligieron.
        ...(input.maxBracket ? { maxBracket: input.maxBracket } : {}),
        ...(input.ruleTags?.length ? { ruleTags: cleanRuleTags(input.ruleTags) } : {}),
        ...(input.tieBreakers && !isDefaultTieBreakers(input.tieBreakers)
          ? { tieBreakers: cleanTieBreakers(input.tieBreakers) }
          : {}),
        ...(input.companionUrl ? { companionUrl: input.companionUrl } : {}),
        status: 'activo',
        publicSlug: uid().replaceAll('-', ''),
        players: [],
        rounds: [],
        createdAt: new Date().toISOString(),
      };
      t.players = (input.players ?? []).slice(0, t.maxPlayers).map((name, index) => ({
        id: uid(),
        name,
        active: true,
        tieBreaker: index + 1,
      }));
      if (t.fixedPairs)
        for (const names of input.pairs ?? []) {
          const pair = t.players.filter((player) => names.includes(player.name));
          const pairId = uid();
          if (pair.length === 2) for (const player of pair) player.pairId = pairId;
        }
      if (supabaseConfigured) {
        await insertTournament(t);
        // Si los jugadores fallan, el torneo ya existe: se conserva sin ellos y se avisa.
        try {
          await insertPlayers(t.id, t.players);
        } catch (error) {
          t.players = [];
          setRemoteError(errorMessage(error, i18n.t('app.tournament.errors.playersFailed')));
        }
      }
      setTournaments((items) => [...items, t]);
      return t;
    },
    updateTournament(id, patch) {
      const current = allTournaments().find((item) => item.id === id);
      if (current?.eventId && 'venueId' in patch) return;
      if (
        current?.eventId &&
        patch.status === 'finalizado' &&
        !current.rounds.some((r) => r.status === 'completada')
      )
        return;
      mutate(
        id,
        (t) => Object.assign(t, patch),
        (t) =>
          persistTournament(t, patch.venueId !== undefined && patch.venueId !== current?.venueId),
      );
    },
    async setTournamentImage(id, image) {
      const imageUrl = await setTournamentImage(id, image);
      setTournaments((items) => items.map((t) => (t.id === id ? { ...t, imageUrl } : t)));
    },
    async setWinnersImage(id, image) {
      const winnersImageUrl = await setWinnersImage(id, image);
      setTournaments((items) => items.map((t) => (t.id === id ? { ...t, winnersImageUrl } : t)));
    },
    removeTournament(id) {
      if (!supabaseConfigured) {
        const current = allTournaments().find((item) => item.id === id);
        if (current?.eventId && !removeDemoEdition(current, allTournaments()))
          return Promise.resolve(false);
        setTournaments((items) => items.filter((t) => t.id !== id));
        return Promise.resolve(true);
      }
      return new Promise<boolean>((resolve) =>
        run(async () => {
          try {
            await deleteRemoteTournament(id);
          } catch (error) {
            resolve(false);
            // `run` muestra el motivo real del error.
            throw error;
          }
          setTournaments((items) => items.filter((t) => t.id !== id));
          resolve(true);
        }),
      );
    },
  };
}
