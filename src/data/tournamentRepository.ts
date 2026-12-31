import { loadSupabase } from '@/lib/supabase/client';
import {
  dataUrl,
  discardImages,
  imageUrl,
  replaceImage,
  tournamentImagePaths,
} from '@/data/imageStorage';
import type { Json } from '@/lib/supabase/database.types';
import type { Pod, ResultOutcome, Tournament } from '@/domain/types';
import { withPartnersTogether } from '@/domain/pairs';
import { enabledWinMethods, isWinMethod } from '@/domain/winMethods';
import { cleanTieBreakers } from '@/domain/tieBreakers';
import { cleanRuleTags, isBracket } from '@/domain/tournamentRules';

type Row = Record<string, unknown>;
type Client = Awaited<ReturnType<typeof client>>;
const asArray = (value: unknown) => (Array.isArray(value) ? (value as Row[]) : []);
const asOutcome = (value: unknown): ResultOutcome | undefined =>
  value === 'win' || value === 'loss' || value === 'draw' ? value : undefined;
/** Fotos listas para mostrar. Sin la migración de la foto, solo puede llegar la del evento. */
const imageUrls = (db: Client, own: unknown, event: unknown, winners: unknown) => ({
  imageUrl: imageUrl(db, 'tournament-images', own),
  winnersImageUrl: imageUrl(db, 'tournament-images', winners),
  eventImageUrl: imageUrl(db, 'event-images', event),
});
const mapTournament = (db: Client, row: Row): Tournament => {
  return withPartnersTogether({
    id: String(row.id),
    eventId: row.event_id ? String(row.event_id) : undefined,
    eventNumber: row.event_number ? Number(row.event_number) : undefined,
    venueId: row.venue_id ? String(row.venue_id) : undefined,
    eventDate: row.event_date ? String(row.event_date) : undefined,
    eventStartsAt: row.event_starts_at ? String(row.event_starts_at) : undefined,
    ownerId: String(row.owner_id),
    name: String(row.name),
    format: String(row.format),
    information: String(row.information ?? ''),
    plannedRounds: Number(row.planned_rounds),
    freeTables: row.free_tables === true,
    fixedPairs: row.fixed_pairs === true,
    status: row.status as Tournament['status'],
    isPublic: Boolean(row.is_public),
    isListed: row.listed === undefined ? undefined : Boolean(row.listed),
    publicSlug: String(row.public_slug),
    maxPlayers: Number(row.max_players ?? 32),
    maxTables: Number(row.max_tables ?? 8),
    tracksKills: Boolean(row.tracks_kills ?? true),
    tracksFirstBlood: Boolean(row.tracks_first_blood ?? false),
    // Sin la migración de forma de victoria las columnas no existen: queda sin definir.
    tracksWinMethod:
      row.tracks_win_method === undefined ? undefined : Boolean(row.tracks_win_method),
    winMethods: Array.isArray(row.win_methods)
      ? enabledWinMethods(row.win_methods.map(String))
      : undefined,
    // Igual que la forma de victoria: sin la migración de reglas del torneo, sin definir.
    maxBracket:
      row.max_bracket === undefined
        ? undefined
        : isBracket(Number(row.max_bracket))
          ? (Number(row.max_bracket) as Tournament['maxBracket'])
          : null,
    // También sin definir mientras falte la migración del enlace.
    companionUrl: row.companion_url === undefined ? undefined : String(row.companion_url),
    ruleTags: Array.isArray(row.rule_tags) ? cleanRuleTags(row.rule_tags) : undefined,
    tieBreakers: Array.isArray(row.tie_breakers) ? cleanTieBreakers(row.tie_breakers) : undefined,
    createdAt: String(row.created_at),
    ...imageUrls(db, row.image_path, (row.event as Row | null)?.image_path, row.winners_image_path),
    players: asArray(row.players).map((p) => ({
      id: String(p.id),
      name: String(p.name),
      active: Boolean(p.is_active),
      tieBreaker: Number(p.tie_breaker),
      profileId: p.profile_id ? String(p.profile_id) : undefined,
      avatarUrl: p.avatar_url ? String(p.avatar_url) : undefined,
      ...(p.pair_id ? { pairId: String(p.pair_id) } : {}),
      deck: p.deck_name
        ? {
            name: String(p.deck_name),
            url: String(p.deck_url ?? ''),
            commander: p.deck_commander ? String(p.deck_commander) : undefined,
            commanderImage: p.deck_commander_image ? String(p.deck_commander_image) : undefined,
            colors: String(p.deck_colors ?? ''),
          }
        : undefined,
    })),
    rounds: asArray(row.rounds)
      .map((round) => ({
        id: String(round.id),
        number: Number(round.number),
        status: round.status as Tournament['rounds'][number]['status'],
        seed: Number(round.seed),
        startedAt: round.started_at ? String(round.started_at) : undefined,
        endedAt: round.ended_at ? String(round.ended_at) : undefined,
        // La base no promete ningún orden, y cambia al guardar una mesa.
        pods: asArray(round.pods)
          .map((pod) => ({
            id: String(pod.id),
            number: Number(pod.number),
            playerIds: asArray(pod.pod_players).map((player) => String(player.player_id)),
            notes: pod.notes ? String(pod.notes) : undefined,
            finishedAt: pod.finished_at ? String(pod.finished_at) : undefined,
            results: asArray(pod.pod_results).map((result) => ({
              playerId: String(result.player_id),
              points: Number(result.points),
              kills: Number(result.kills),
              firstBlood: Boolean(result.first_blood),
              outcome: asOutcome(result.outcome),
              winMethod: isWinMethod(result.win_method) ? result.win_method : undefined,
            })),
          }))
          .sort((a, b) => a.number - b.number),
      }))
      .sort((a, b) => a.number - b.number),
  });
};
/**
 * Columnas de la forma de victoria. Solo se envían si el torneo ya las conoce: así, crear o
 * editar torneos sigue funcionando aunque la migración todavía no esté aplicada.
 */
const winMethodColumns = (t: Tournament) =>
  t.tracksWinMethod === undefined
    ? {}
    : { tracks_win_method: t.tracksWinMethod, win_methods: enabledWinMethods(t.winMethods) };

/** Bracket, etiquetas y desempate: se envían solo si el torneo ya los conoce (ver winMethodColumns). */
const tournamentRuleColumns = (t: Tournament) => ({
  ...(t.maxBracket === undefined ? {} : { max_bracket: t.maxBracket }),
  ...(t.ruleTags === undefined ? {} : { rule_tags: cleanRuleTags(t.ruleTags) }),
  ...(t.tieBreakers === undefined ? {} : { tie_breakers: cleanTieBreakers(t.tieBreakers) }),
});

/** Enlace de Companion: se envía solo si el torneo ya lo conoce (ver winMethodColumns). */
const companionColumn = (t: Tournament) =>
  t.companionUrl === undefined ? {} : { companion_url: t.companionUrl };

/** En Explorar: se envía solo si el torneo ya lo conoce (ver winMethodColumns). */
const listedColumn = (t: Tournament) => (t.isListed === undefined ? {} : { listed: t.isListed });

async function client() {
  const db = await loadSupabase();
  if (!db) throw new Error('Supabase no está configurado.');
  return db;
}
const TOURNAMENT_COLUMNS =
  '*, event:events(image_path), players(*), rounds(*, pods(*, pod_players(*), pod_results(*)))';

export async function loadOwnerTournaments(userId: string) {
  const db = await client();
  const { data, error } = await db
    .from('tournaments')
    .select(TOURNAMENT_COLUMNS)
    .eq('owner_id', userId)
    .order('created_at');
  if (error) throw error;
  return asArray(data).map((row) => mapTournament(db, row));
}
export async function loadAllTournaments() {
  const db = await client();
  const { data, error } = await db
    .from('tournaments')
    .select(TOURNAMENT_COLUMNS)
    .order('created_at');
  if (error) throw error;
  return asArray(data).map((row) => mapTournament(db, row));
}
export async function loadPublicTournament(slug: string): Promise<Tournament | undefined> {
  const db = await client();
  const { data, error } = await db.rpc('get_public_tournament', { slug });
  if (error) throw error;
  if (!data) return undefined;
  const { imagePath, eventImagePath, winnersImagePath, ...tournament } = data as Row;
  return withPartnersTogether({
    ...(tournament as unknown as Tournament),
    ...imageUrls(db, imagePath, eventImagePath, winnersImagePath),
  });
}

/** Cambia la foto, o la quita con `null`. Devuelve la dirección para mostrarla. */
export async function setTournamentImage(id: string, image: Blob | null) {
  const db = await loadSupabase();
  if (!db) return image ? dataUrl(image) : undefined;
  const path = await replaceImage(db, 'tournament-images', id, image, async (next) => {
    const { data, error } = await db.rpc('set_tournament_image', {
      tournament_id: id,
      // La función acepta `null` para quitarla; los tipos generados no lo indican.
      path: next as string,
    });
    if (error) throw error;
    return data;
  });
  return imageUrl(db, 'tournament-images', path);
}

/** Igual que `setTournamentImage`, para la foto de los ganadores. */
export async function setWinnersImage(id: string, image: Blob | null) {
  const db = await loadSupabase();
  if (!db) return image ? dataUrl(image) : undefined;
  const path = await replaceImage(db, 'tournament-images', id, image, async (next) => {
    const { data, error } = await db.rpc('set_tournament_winners_image', {
      tournament_id: id,
      // La función acepta `null` para quitarla; los tipos generados no lo indican.
      path: next as string,
    });
    if (error) throw error;
    return data;
  });
  return imageUrl(db, 'tournament-images', path);
}

/** Dice si la base ya tiene la columna de la foto de los ganadores, para ofrecerla o no. */
export async function winnersImageReady() {
  const db = await loadSupabase();
  if (!db) return true;
  const { error } = await db.from('tournaments').select('winners_image_path').limit(1);
  return !error;
}

/** Dice si la base ya conoce las parejas fijas, para ofrecerlas o no al crear un torneo. */
export async function fixedPairsReady() {
  const db = await loadSupabase();
  if (!db) return true;
  const { error } = await db.from('tournaments').select('fixed_pairs').limit(1);
  return !error;
}

export async function insertTournament(t: Tournament) {
  const { error } = await (await client()).from('tournaments').insert({
    id: t.id,
    owner_id: t.ownerId,
    ...(!t.eventId && t.venueId ? { venue_id: t.venueId } : {}),
    name: t.name,
    format: t.format,
    information: t.information,
    planned_rounds: t.plannedRounds,
    // No cambia después de crearlo; solo se envía si se eligió (ver winMethodColumns).
    ...(t.freeTables ? { free_tables: true } : {}),
    ...(t.fixedPairs ? { fixed_pairs: true } : {}),
    status: t.status,
    is_public: t.isPublic,
    public_slug: t.publicSlug,
    max_players: t.maxPlayers,
    max_tables: t.maxTables,
    tracks_kills: t.tracksKills ?? true,
    tracks_first_blood: t.tracksFirstBlood ?? false,
    ...winMethodColumns(t),
    ...tournamentRuleColumns(t),
    ...companionColumn(t),
    ...listedColumn(t),
  });
  if (error) throw error;
}
/** `withVenue`: la base puede haberla quitado (sin permiso), así que solo se envía si se cambió. */
export async function persistTournament(t: Tournament, withVenue = false) {
  const { error } = await (
    await client()
  )
    .from('tournaments')
    .update({
      name: t.name,
      ...(withVenue && !t.eventId ? { venue_id: t.venueId ?? null } : {}),
      format: t.format,
      information: t.information,
      planned_rounds: t.plannedRounds,
      status: t.status,
      is_public: t.isPublic,
      max_players: t.maxPlayers,
      max_tables: t.maxTables,
      tracks_kills: t.tracksKills ?? true,
      tracks_first_blood: t.tracksFirstBlood ?? false,
      ...winMethodColumns(t),
      ...tournamentRuleColumns(t),
      ...companionColumn(t),
      ...listedColumn(t),
    })
    .eq('id', t.id);
  if (error) throw error;
}
export async function persistTournamentSnapshot(t: Tournament) {
  const { error } = await (
    await client()
  ).rpc('save_tournament_snapshot', {
    snapshot: t as unknown as Json,
  });
  if (error) throw error;
}
export async function insertPlayers(tournamentId: string, players: Tournament['players']) {
  if (!players.length) return;
  const { error } = await (await client()).from('players').insert(
    players.map((p) => ({
      id: p.id,
      tournament_id: tournamentId,
      name: p.name,
      is_active: p.active,
      tie_breaker: p.tieBreaker,
      ...(p.pairId ? { pair_id: p.pairId } : {}),
    })),
  );
  if (error) throw error;
}
/** Guarda con quién juega cada persona; sin `pairId`, queda sin pareja. Van todas juntas o ninguna. */
export async function persistPairs(tournamentId: string, players: Tournament['players']) {
  if (!players.length) return;
  const { error } = await (
    await client()
  ).rpc('save_player_pairs', {
    p_tournament_id: tournamentId,
    p_pairs: players.map((player) => ({ player: player.id, pair: player.pairId ?? null })),
  });
  if (error) throw error;
}
/** Retira o devuelve al torneo a varias personas a la vez. */
export async function persistActive(players: Tournament['players']) {
  const { error } = await (
    await client()
  )
    .from('players')
    .update({ is_active: players[0].active })
    .in(
      'id',
      players.map((player) => player.id),
    );
  if (error) throw error;
}
export async function persistPlayer(player: Tournament['players'][number]) {
  const { error } = await (
    await client()
  )
    .from('players')
    .update({ name: player.name, is_active: player.active })
    .eq('id', player.id);
  if (error) throw error;
}
export async function removeRemotePlayer(id: string) {
  const { error } = await (await client()).from('players').delete().eq('id', id);
  if (error) throw error;
}
export async function insertRound(tournamentId: string, round: Tournament['rounds'][number]) {
  const db = await client();
  const { error } = await db.from('rounds').insert({
    id: round.id,
    tournament_id: tournamentId,
    number: round.number,
    status: round.status,
    seed: round.seed,
    started_at: round.startedAt ?? null,
    ended_at: round.endedAt ?? null,
  });
  if (error) throw error;
  for (const pod of round.pods) {
    const { error: podError } = await db
      .from('pods')
      .insert({ id: pod.id, round_id: round.id, number: pod.number });
    if (podError) throw podError;
    const { error: membersError } = await db
      .from('pod_players')
      .insert(pod.playerIds.map((playerId) => ({ pod_id: pod.id, player_id: playerId })));
    if (membersError) throw membersError;
  }
}
export async function persistRound(round: Tournament['rounds'][number]) {
  const { error } = await (
    await client()
  )
    .from('rounds')
    .update({
      status: round.status,
      started_at: round.startedAt ?? null,
      ended_at: round.endedAt ?? null,
    })
    .eq('id', round.id);
  if (error) throw error;
}
/**
 * `withWinMethod`: el torneo ya tiene la columna (migración aplicada). Así también se puede
 * borrar una forma de victoria guardada; sin la columna, no se envía.
 */
export async function persistPod(
  pod: Pod,
  withWinMethod = pod.results?.some((r) => r.winMethod) ?? false,
) {
  const db = await client();
  const { error } = await db
    .from('pods')
    .update({ notes: pod.notes ?? null, finished_at: pod.finishedAt ?? null })
    .eq('id', pod.id);
  if (error) throw error;
  if (pod.results?.length) {
    const { error: resultError } = await db.from('pod_results').upsert(
      pod.results.map((r) => ({
        pod_id: pod.id,
        player_id: r.playerId,
        points: r.points,
        kills: r.kills,
        first_blood: r.firstBlood ?? false,
        outcome: r.outcome ?? null,
        ...(withWinMethod ? { win_method: r.winMethod ?? null } : {}),
      })),
      { onConflict: 'pod_id,player_id' },
    );
    if (resultError) throw resultError;
  }
}
export async function persistRoundMembers(pods: Pod[]) {
  const db = await client();
  const ids = pods.map((p) => p.id);
  const { error } = await db.from('pod_players').delete().in('pod_id', ids);
  if (error) throw error;
  const assignments = pods.flatMap((pod) =>
    pod.playerIds.map((playerId) => ({ pod_id: pod.id, player_id: playerId })),
  );
  const { error: insertError } = await db.from('pod_players').insert(assignments);
  if (insertError) throw insertError;
}
/** Cancela una mesa libre. Responde falso si ya no estaba en juego: no borra un resultado guardado. */
export async function deletePlayingTable(id: string) {
  const { data, error } = await (
    await client()
  )
    .from('rounds')
    .delete()
    .eq('id', id)
    .eq('status', 'activa')
    .select('id');
  if (error) throw error;
  return data.length > 0;
}
export async function deleteRemoteRound(id: string) {
  const { error } = await (await client()).from('rounds').delete().eq('id', id);
  if (error) throw error;
}
export async function deleteRemoteTournament(id: string) {
  const db = await client();
  // Antes de borrar: después ya no se podría saber qué fotos tenía.
  const { data: saved } = await db.from('tournaments').select('*').eq('id', id).maybeSingle();
  const { error } = await db.rpc('delete_tournament', { tournament_id: id });
  if (error) throw error;
  await discardImages(db, 'tournament-images', tournamentImagePaths(saved));
}
