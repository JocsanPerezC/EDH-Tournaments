import { useState } from 'react';
import { PlayerCard } from '@/components/player/PlayerCard';

/** Apodo de un jugador con cuenta: abre su ficha sin salir de la página. */
export function PlayerLink({
  nickname,
  avatarUrl,
  onChange,
}: {
  nickname: string;
  avatarUrl?: string;
  onChange?: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="player-link"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {nickname}
      </button>
      {open && (
        <PlayerCard
          nickname={nickname}
          avatarUrl={avatarUrl}
          onChange={onChange}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

/** Nombre de un participante; si no tiene cuenta (o quien mira no inició sesión), solo el texto. */
export function ParticipantName({
  player,
}: {
  player: { name: string; avatarUrl?: string; hasAccount?: boolean };
}) {
  return player.hasAccount ? (
    <PlayerLink nickname={player.name} avatarUrl={player.avatarUrl} />
  ) : (
    player.name
  );
}
