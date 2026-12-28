/** Resultado que envía la mesa desde Life Counter; no cuenta hasta que quien organiza lo guarda. */
import { podSaveError } from '@/domain/podSave';
import type { Pod, Result, Tournament } from '@/domain/types';

export interface TableReport {
  podId: string;
  /** Quién lo envió; falta si ya no está en el torneo. */
  reporter?: string;
  results: Result[];
  finishedAt: string;
  /** Tal como llega de la base: también dice qué envío se está revisando. */
  reportedAt: string;
  /** La mesa ya había enviado otro resultado. */
  corrected: boolean;
  /** `used`: quien organiza ya guardó la mesa con él. */
  status: 'pending' | 'used';
}

type Rules = Pick<Tournament, 'tracksKills' | 'tracksFirstBlood' | 'tracksWinMethod'>;

function sameResults(rules: Rules, saved: Result[], reported: Result[]) {
  return reported.every((result) => {
    const other = saved.find((item) => item.playerId === result.playerId);
    return (
      other?.outcome === result.outcome &&
      other?.points === result.points &&
      (rules.tracksKills === false || other?.kills === result.kills) &&
      (!rules.tracksFirstBlood || Boolean(other?.firstBlood) === Boolean(result.firstBlood)) &&
      (!rules.tracksWinMethod || other?.winMethod === result.winMethod)
    );
  });
}

/**
 * Qué hacer con lo que envió la mesa. `waiting`: falta confirmarlo. `different`: la mesa ya está
 * guardada y llegó otro resultado. Sin definir: nada que revisar.
 */
export function reportState(
  rules: Rules,
  pod: Pod,
  report: TableReport | undefined,
): 'waiting' | 'different' | undefined {
  if (!report || report.status !== 'pending') return undefined;
  if (
    report.results.length !== pod.playerIds.length ||
    !pod.playerIds.every((id) => report.results.some((result) => result.playerId === id))
  )
    return undefined;
  if (!pod.results?.length || podSaveError(rules, pod) !== undefined) return 'waiting';
  return sameResults(rules, pod.results, report.results) ? undefined : 'different';
}

/** La mesa como quedaría al confirmar lo que envió. */
export const reportedPod = (pod: Pod, report: TableReport): Pod => ({
  ...pod,
  finishedAt: report.finishedAt,
  results: pod.playerIds.flatMap(
    (playerId) => report.results.find((result) => result.playerId === playerId) ?? [],
  ),
});
