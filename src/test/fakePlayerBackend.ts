import type { Tournament } from '@/domain/types';

/**
 * Supabase de mentira para recorrer la app como jugador: una cuenta, un torneo al que unirse con un
 * código y sus mazos. Solo responde lo que piden esas pantallas; las reglas y los permisos de verdad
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
      try {
        return { data: rpcs[name]?.(args) ?? [], error: null };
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
