import { Avatar } from '@/components/ui/Avatar';
import type { Player } from '@/domain/types';

/** La foto o inicial de quien juega; con parejas fijas, las dos, una junto a la otra. */
export function PairFaces({ players, className }: { players: Player[]; className: string }) {
  const faces = players.map((player) => (
    <Avatar key={player.id} name={player.name} src={player.avatarUrl} className={className} />
  ));
  return faces.length > 1 ? <span className="pair-faces">{faces}</span> : faces[0];
}
