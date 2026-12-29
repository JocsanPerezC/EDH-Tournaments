import type { EventSeries } from '@/domain/events';
import type { Tournament } from '@/domain/types';
import type { Venue } from '@/domain/venues';

/**
 * Supabase de mentira para recorrer la app como jugador: una cuenta, un torneo al que unirse con un
 * código, sus mazos, sus amigos y las sedes que sigue. Solo responde lo que piden esas pantallas; las reglas y los permisos de verdad
 * se prueban en `tests/db/`.
 */
type Row = Record<string, unknown>;
type Session = { user: { id: string; email: string; user_metadata: Row } } | null;

export const PLAYER = { id: 'cuenta-ana', email: 'ana@ejemplo.com', password: 'clave-de-prueba' };

export function createPlayerBackend(tournament: Tournament, code: string, nickname: string) {
  const state = {
    session: null as Session,
    joined: false,
    /** El organizador ya inició rondas: el torneo se ve en juego y el mazo queda fijo. */
    started: false,
    decks: [] as Row[],
    deckId: null as string | null,
    friends: [] as string[],
    received: [] as string[],
    sent: [] as string[],
    /** Lo publicado en Explorar y las sedes que sigue la cuenta, primero la última. */
    venues: [] as Venue[],
    events: [] as EventSeries[],
    follows: [] as string[],
    /** Falta la migración: la base no conoce estas funciones. */
    missing: [] as string[],
    /** Funciones que fallan, como al quedarse sin conexión. */
    failing: [] as string[],
  };
  const drop = (list: string[], name: unknown) => list.filter((item) => item !== name);
  const relation = (name: string) => {
    if (name === nickname) return 'self';
    if (state.friends.includes(name)) return 'friends';
    if (state.sent.includes(name)) return 'sent';
    return state.received.includes(name) ? 'received' : 'none';
  };
  let notify: (event: string, session: Session) => void = () => {};
  const deck = () => state.decks.find((item) => item.id === state.deckId);
  const failure = (message: string, code?: string) => ({ data: null, error: { message, code } });

  const rpcs: Record<string, (args: Row) => unknown> = {
    join_tournament: ({ p_token, p_name }) => {
      if (p_token !== code || p_name !== nickname) throw new Error('Invitation is not available');
      state.joined = true;
      return { tournamentId: tournament.id };
    },
    set_my_tournament_deck: ({ p_deck_id }) => {
      if (state.started) throw new Error('Tournament already started');
      state.deckId = p_deck_id as string | null;
      return null;
    },
    get_my_player_tournaments: () =>
      state.joined
        ? [
            {
              tournament_id: tournament.id,
              name: tournament.name,
              format: tournament.format,
              status: tournament.status,
              public_slug: tournament.publicSlug,
              planned_rounds: tournament.plannedRounds,
              round_count: state.started ? tournament.rounds.length : 0,
              completed_round_count: state.started ? tournament.rounds.length - 1 : 0,
              participant_name: nickname,
              created_at: tournament.createdAt,
              deck_id: state.deckId,
              deck_name: deck()?.name,
              deck_commander: deck()?.commander_name,
              deck_colors: deck()?.color_identity,
              deck_locked: state.started,
            },
          ]
        : [],
    get_public_tournament: ({ slug }) =>
      slug === tournament.publicSlug
        ? { ...tournament, rounds: state.started ? tournament.rounds : [] }
        : null,
    get_my_player_statistics: () => [
      { tournaments_played: 1, rounds_played: 1, wins: 1, points: 5, kills: 2 },
    ],
    get_my_player_tournament_results: () => [
      {
        tournament_id: tournament.id,
        name: tournament.name,
        format: tournament.format,
        public_slug: tournament.publicSlug,
        created_at: tournament.createdAt,
        player_count: 8,
        position: 2,
        is_final: false,
        rounds_played: 1,
        wins: 1,
        points: 5,
      },
    ],
    get_my_recent_results: () => [
      { tournament_name: tournament.name, round_number: 1, outcome: 'win', points: 5, kills: 2 },
    ],
    get_my_friends: () => ({
      friends: state.friends.map((name) => ({ nickname: name, visible: true, commander: null })),
      received: state.received.map((name) => ({ nickname: name, tournament: tournament.name })),
      sent: state.sent.map((name) => ({ nickname: name })),
      suggestions: [],
    }),
    count_friend_requests: () => state.received.length,
    // Todos tienen su perfil en «Mis amigos».
    get_player_card: ({ p_nickname }) => {
      const name = String(p_nickname);
      const card = {
        nickname: name,
        memberSince: '2026-10-08T00:00:00Z',
        relation: relation(name),
      };
      const profile = { ...card, history: [], recent: [], winMethods: [], decks: [] };
      return { ...card, profile: card.relation === 'friends' ? profile : null };
    },
    send_friend_request: ({ p_nickname }) => {
      const name = String(p_nickname);
      if (!tournament.players.some((player) => player.name === name)) return 'not_found';
      if (relation(name) !== 'none') return relation(name);
      state.sent.push(name);
      return 'sent';
    },
    answer_friend_request: ({ p_nickname, p_accept }) => {
      state.received = drop(state.received, p_nickname);
      if (p_accept) state.friends.push(String(p_nickname));
      return true;
    },
    remove_friend: ({ p_nickname }) => {
      state.friends = drop(state.friends, p_nickname);
      return true;
    },
    list_events: () => state.events,
    get_event: ({ event_id }) => {
      const event = state.events.find((item) => item.id === event_id);
      return event ? { ...event, tournaments: [], canManage: false } : null;
    },
    list_public_venues: () => state.venues,
    get_public_venue: ({ venue_id }) => {
      const venue = state.venues.find((item) => item.id === venue_id);
      const events = state.events.filter((event) => event.venueId === venue_id);
      return venue ? { ...venue, events, tournaments: [] } : null;
    },
    get_followed_venues: () =>
      state.follows.map((id) => state.venues.find((venue) => venue.id === id)),
    set_venue_follow: ({ p_venue_id, p_follow }) => {
      const id = String(p_venue_id);
      state.follows = p_follow ? [id, ...drop(state.follows, id)] : drop(state.follows, id);
      return p_follow;
    },
    get_my_last_event: () => null,
  };

  /** Tabla con lo justo del constructor de consultas: se encadena y se espera. */
  const table = (name: string) => {
    let result: unknown = name === 'decks' ? state.decks : [];
    const query = {
      select: () => query,
      order: () => query,
      eq: () => query,
      insert: (row: Row) => {
        state.decks.unshift({ id: `mazo-${state.decks.length + 1}`, ...row });
        return query;
      },
      maybeSingle: () => {
        result = { role: 'player', role_locked: true, legal_consent_required: false, nickname };
        return query;
      },
      then: (done: (value: unknown) => unknown) =>
        Promise.resolve({ data: result, error: null }).then(done),
    };
    return query;
  };

  const client = {
    auth: {
      getSession: async () => ({ data: { session: state.session } }),
      onAuthStateChange: (listener: typeof notify) => {
        notify = listener;
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
      signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
        if (email !== PLAYER.email || password !== PLAYER.password)
          return failure('Invalid login credentials', 'invalid_credentials');
        signIn();
        notify('SIGNED_IN', state.session);
        return { data: {}, error: null };
      },
    },
    functions: { invoke: async () => ({ data: {}, error: null }) },
    from: table,
    rpc: async (name: string, args: Row = {}) => {
      if (state.missing.includes(name)) return failure('Function not found', 'PGRST202');
      if (state.failing.includes(name)) return failure('Failed to fetch');
      try {
        return { data: name in rpcs ? rpcs[name](args) : [], error: null };
      } catch (error) {
        return { data: null, error };
      }
    },
  };
  const signIn = () => {
    state.session = { user: { id: PLAYER.id, email: PLAYER.email, user_metadata: {} } };
  };
  return { client, state, signIn };
}
