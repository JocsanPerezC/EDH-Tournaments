import { mapPublicProfile, type PublicProfile } from '@/data/publicProfileRepository';
import { loadSupabase } from '@/lib/supabase/client';

type Person = { nickname: string; avatarUrl?: string };

export type Friend = Person & {
  /** Falso si su perfil es «Solo yo»: ni sus amigos lo ven. */
  visible: boolean;
  commander?: { name: string; colors: string };
};

/** Alguien con quien se jugó; `tournament` es el último torneo juntos. */
export type KnownPlayer = Person & { tournament?: string };

export type FriendList = {
  friends: Friend[];
  received: KnownPlayer[];
  sent: Person[];
  suggestions: KnownPlayer[];
};

/** Qué es un jugador para quien mira. */
export type FriendRelation = 'self' | 'friends' | 'sent' | 'received' | 'none';

/** Ficha de un jugador. `profile` falta si quien mira no lo puede ver. */
export type PlayerCardData = Person & {
  memberSince: string;
  relation: FriendRelation;
  profile?: PublicProfile;
};

/** Respuesta al enviar una solicitud; las dos primeras son las que salieron bien. */
export type FriendRequestResult =
  'sent' | 'accepted' | 'friends' | 'pending' | 'self' | 'not_found' | 'limit';

async function client() {
  const db = await loadSupabase();
  if (!db) throw new Error('Supabase no está configurado.');
  return db;
}

type Row = Record<string, unknown>;
const list = (value: unknown) => (Array.isArray(value) ? (value as Row[]) : []);
const text = (value: unknown) => (value ? String(value) : undefined);
const person = (row: Row): Person => ({
  nickname: String(row.nickname),
  avatarUrl: text(row.avatarUrl),
});
const known = (row: Row): KnownPlayer => ({ ...person(row), tournament: text(row.tournament) });

export async function loadFriends(): Promise<FriendList> {
  const { data, error } = await (await client()).rpc('get_my_friends');
  if (error) throw error;
  const row = (data ?? {}) as Row;
  return {
    friends: list(row.friends).map((friend) => {
      const commander = friend.commander as Row | null;
      return {
        ...person(friend),
        visible: Boolean(friend.visible),
        commander: commander
          ? { name: String(commander.name), colors: String(commander.colors ?? '') }
          : undefined,
      };
    }),
    received: list(row.received).map(known),
    sent: list(row.sent).map(person),
    suggestions: list(row.suggestions).map(known),
  };
}

/** `undefined` si ya no existe ese jugador. */
export async function loadPlayerCard(nickname: string): Promise<PlayerCardData | undefined> {
  const { data, error } = await (await client()).rpc('get_player_card', { p_nickname: nickname });
  if (error) throw error;
  if (!data) return undefined;
  const row = data as Row;
  return {
    ...person(row),
    memberSince: String(row.memberSince),
    relation: row.relation as FriendRelation,
    profile: row.profile ? mapPublicProfile(row.profile as Row) : undefined,
  };
}

export async function sendFriendRequest(nickname: string): Promise<FriendRequestResult> {
  const { data, error } = await (
    await client()
  ).rpc('send_friend_request', { p_nickname: nickname });
  if (error) throw error;
  return data as FriendRequestResult;
}

export async function answerFriendRequest(nickname: string, accept: boolean) {
  const { error } = await (
    await client()
  ).rpc('answer_friend_request', { p_nickname: nickname, p_accept: accept });
  if (error) throw error;
}

export async function cancelFriendRequest(nickname: string) {
  const { error } = await (await client()).rpc('cancel_friend_request', { p_nickname: nickname });
  if (error) throw error;
}

export async function removeFriend(nickname: string) {
  const { error } = await (await client()).rpc('remove_friend', { p_nickname: nickname });
  if (error) throw error;
}

/** Solicitudes por responder, para el aviso del menú. */
export async function countFriendRequests() {
  const db = await loadSupabase();
  if (!db) return 0;
  const { data, error } = await db.rpc('count_friend_requests');
  if (error) throw error;
  return Number(data ?? 0);
}
