import { ParticipantName } from '@/components/player/PlayerLink';
import { standingPlayers } from '@/domain/pairs';
import type { Standing } from '@/domain/types';
import i18n from '@/i18n';

/** El nombre de un puesto: el de la persona o, con parejas fijas, los de las dos. */
export function StandingNames({ row }: { row: Pick<Standing, 'player' | 'partner'> }) {
  const [player, partner] = standingPlayers(row);
  if (!partner) return <ParticipantName player={player} />;
  const and = new Intl.ListFormat(i18n.language, { type: 'conjunction' })
    .formatToParts([player.name, partner.name])
    .find((part) => part.type === 'literal');
  return (
    <>
      <ParticipantName player={player} />
      {and?.value}
      <ParticipantName player={partner} />
    </>
  );
}
