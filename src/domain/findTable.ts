import { plainText } from '@/domain/places';
import type { Pod, Round } from '@/domain/types';

/** Las mesas de la ronda donde juega alguien con ese nombre (basta una parte, sin tildes). */
export function findTables(
  round: Pick<Round, 'pods'>,
  names: Record<string, string>,
  query: string,
): { pod: Pod; playerIds: string[] }[] {
  const wanted = plainText(query);
  if (wanted.length < 2) return [];
  return round.pods.flatMap((pod) => {
    const playerIds = pod.playerIds.filter((id) => plainText(names[id] ?? '').includes(wanted));
    return playerIds.length ? [{ pod, playerIds }] : [];
  });
}
