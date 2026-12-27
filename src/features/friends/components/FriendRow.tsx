import type { ReactNode } from 'react';
import { Avatar } from '@/components/ui/Avatar';

/** Foto, apodo y una línea de ayuda; lo comparten todas las listas de amigos. */
export function FriendRow({
  nickname,
  avatarUrl,
  name = nickname,
  detail,
}: {
  nickname: string;
  avatarUrl?: string;
  /** El apodo, si se puede tocar para abrir la ficha. */
  name?: ReactNode;
  detail?: ReactNode;
}) {
  return (
    <>
      <Avatar name={nickname} src={avatarUrl} className="friend-row__avatar" />
      <span className="friend-row__text">
        <strong>{name}</strong>
        {detail && <small>{detail}</small>}
      </span>
    </>
  );
}
