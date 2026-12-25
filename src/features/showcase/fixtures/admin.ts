import type { AdminOverview, AdminProfile } from '@/data/adminRepository';

const adminProfile = (
  id: string,
  displayName: string,
  nickname: string,
  role: AdminProfile['role'],
  createdAt: string,
): AdminProfile => ({ id, displayName, nickname, role, createdAt, consentPending: false });

/** Consola de administración: cuentas y torneos de ejemplo, del más reciente al más antiguo. */
export const showcaseAdminOverview: AdminOverview = {
  profiles: [
    adminProfile('acc-1', 'Valeria Mora', 'Vale', 'organizer', '2026-11-20T10:00:00Z'),
    adminProfile('acc-2', 'Diego Solís', 'Dieguito', 'organizer', '2026-11-12T10:00:00Z'),
    adminProfile('acc-3', 'Ana Jiménez', 'Anita', 'player', '2026-11-02T10:00:00Z'),
    adminProfile('acc-4', 'Luis Rojas', 'Lucho', 'organizer', '2026-10-18T10:00:00Z'),
    adminProfile('acc-5', 'Sofía Vargas', 'Sofi', 'admin', '2026-10-01T10:00:00Z'),
    {
      ...adminProfile('acc-6', 'Carlos Méndez', '', 'player', '2026-09-21T10:00:00Z'),
      consentPending: true,
    },
    {
      ...adminProfile('acc-7', 'Marta Quesada', 'Marta', 'player', '2026-08-30T10:00:00Z'),
      suspendedAt: '2026-11-10T10:00:00Z',
    },
  ],
  activePlayerCount: 58,
  tournaments: [
    ['t-1', 'acc-1', 'Liga de los jueves', 'activo', true, 14, 3],
    ['t-2', 'acc-2', 'Commander Night', 'activo', false, 8, 1],
    ['t-3', 'acc-4', 'Copa Brawl de octubre', 'finalizado', true, 22, 5],
    ['t-4', 'acc-1', 'Precon Party', 'finalizado', true, 12, 4],
    ['t-5', 'acc-9', 'Torneo de verano', 'finalizado', false, 6, 3],
  ].map(([id, ownerId, name, status, isPublic, playerCount, roundCount], index) => ({
    id: String(id),
    ownerId: String(ownerId),
    name: String(name),
    format: 'Commander',
    status: String(status),
    isPublic: Boolean(isPublic),
    createdAt: `2026-11-${String(24 - index * 4).padStart(2, '0')}T18:00:00Z`,
    playerCount: Number(playerCount),
    roundCount: Number(roundCount),
    eventId: id === 't-1' ? 'ev-1' : id === 't-4' ? 'ev-2' : undefined,
  })),
  events: [
    {
      id: 'ev-1',
      name: 'Liga de los jueves',
      format: 'Commander',
      ownerId: 'acc-1',
      venueId: 've-1',
      status: 'active',
      closed: false,
      visibility: 'public',
      hidden: false,
      imageUrl: '/og-image.png',
      tournamentCount: 1,
    },
    {
      id: 'ev-2',
      name: 'Precon Party',
      format: 'Precon',
      ownerId: 'acc-1',
      venueId: 've-2',
      status: 'ended',
      closed: true,
      visibility: 'unlisted',
      hidden: false,
      tournamentCount: 1,
    },
    {
      id: 'ev-3',
      name: 'Spam de prueba',
      format: 'Commander',
      ownerId: 'acc-2',
      venueId: 've-3',
      status: 'paused',
      closed: false,
      visibility: 'private',
      hidden: true,
      tournamentCount: 0,
    },
  ],
  venues: (
    [
      ['ve-1', 'acc-1', 'La Taberna del Dragón', 'CR', 'San José', 'Escazú', true, false],
      ['ve-2', 'acc-1', 'Casa de Vale', 'CR', 'Heredia', 'Barva', false, false],
      ['ve-3', 'acc-2', 'Mesa Redonda', 'ES', 'Madrid', 'Madrid', false, true],
    ] as const
  ).map(([id, ownerId, name, country, province, canton, isPublic, hidden]) => ({
    id,
    ownerId,
    name,
    country,
    province,
    canton,
    isPublic,
    hidden,
    eventCount: 1,
  })),
  errors: [
    {
      id: 1,
      kind: 'render',
      message: "Cannot read properties of undefined (reading 'players')",
      stack:
        "TypeError: Cannot read properties of undefined (reading 'players')\n    at Rounds (/assets/routes-a1b2.js:12:3401)\n    at div\n    at TournamentLayout",
      route: '/tournaments/[id]/rounds',
      version: '2d853d5',
      browser: 'Safari · iOS',
      occurrences: 7,
      lastProfileId: 'acc-1',
      firstSeenAt: '2026-11-24T18:00:00Z',
      lastSeenAt: '2026-11-25T19:12:00Z',
      resolved: false,
    },
    {
      id: 2,
      kind: 'request',
      message:
        'POST /rest/v1/rpc/save_event → 403: 42501 permission denied for function save_event',
      stack: '',
      route: '/eventos/nuevo',
      version: '2d853d5',
      browser: 'Chrome · Android',
      occurrences: 1,
      firstSeenAt: '2026-11-25T17:40:00Z',
      lastSeenAt: '2026-11-25T17:40:00Z',
      resolved: false,
    },
  ],
};
