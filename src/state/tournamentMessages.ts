import i18n from '@/i18n';
import { pairRoundError } from '@/domain/pairs';
import type { Tournament } from '@/domain/types';
import { TableSizeError } from '@/domain/tableSizes';
import { maxTournamentsPerOrganizer } from '@/domain/tournamentLimits';

/** Avisos del torneo que salen de la lógica pura, en el idioma de la interfaz. */

export const tournamentLimitMessage = () =>
  i18n.t('app.tournament.errors.tournamentLimit', { count: maxTournamentsPerOrganizer });

/** Por qué todavía no se puede jugar por parejas; sin nada, se puede. */
export function pairsMessage(tournament: Tournament) {
  const reason = pairRoundError(tournament);
  return (
    reason &&
    i18n.t(`app.pairs.errors.${reason}`, {
      count: tournament.players.filter((player) => player.active).length,
    })
  );
}

/** Por qué no se pudo armar las mesas de una ronda. */
export function pairingErrorMessage(reason: unknown) {
  if (reason instanceof TableSizeError) return i18n.t(`app.tournament.errors.${reason.reason}`);
  return reason instanceof Error ? reason.message : i18n.t('app.tournament.errors.pairingFailed');
}
