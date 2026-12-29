import type { FriendList, PlayerCardData } from '@/data/friendsRepository';
import { showcasePublicProfile } from '@/features/showcase/fixtures/players';

const commanders = [
  { name: "Atraxa, Praetors' Voice", colors: 'WUBG' },
  { name: 'Krenko, Mob Boss', colors: 'R' },
  { name: "Yuriko, the Tiger's Shadow", colors: 'UB' },
];

export const showcaseFriends: FriendList = {
  received: [
    { nickname: 'lunaverde', tournament: 'Copa de diciembre' },
    { nickname: 'NinjaDeCartago', tournament: 'cEDH de noviembre' },
  ],
  friends: [
    'DragonTico',
    'mari_blue',
    'KikeStorm',
    'AlfaOmega',
    'chepe_edh',
    'Tutor de Heredia',
  ].map((nickname, index) => ({
    nickname,
    avatarUrl: index ? undefined : '/default-avatar.svg',
    visible: index !== 2,
    commander: index === 2 || index === 5 ? undefined : commanders[index % 3],
  })),
  sent: [{ nickname: 'ManaRoto' }, { nickname: 'Lucho7' }],
  suggestions: [
    { nickname: 'sofi.mtg', tournament: 'Copa de diciembre' },
    { nickname: 'TopDeckTere', tournament: 'Noche de mesas' },
  ],
};

export const showcaseNoFriends: FriendList = {
  received: [],
  friends: [],
  sent: [],
  suggestions: [],
};

/** Una amiga con el perfil visible y alguien que lo tiene privado. */
export const showcaseFriendCard: PlayerCardData = {
  nickname: showcasePublicProfile.nickname,
  memberSince: showcasePublicProfile.memberSince,
  relation: 'friends',
  profile: showcasePublicProfile,
};
export const showcasePrivateCard: PlayerCardData = {
  nickname: 'NinjaDeCartago',
  memberSince: showcasePublicProfile.memberSince,
  relation: 'none',
};
