import type { ResultOutcome } from '@/domain/types';
import type { TableReport } from '@/domain/tableReport';
import { isWinMethod } from '@/domain/winMethods';
import { loadSupabase } from '@/lib/supabase/client';

type Row = Record<string, unknown>;
const list = (value: unknown) => (Array.isArray(value) ? (value as Row[]) : []);

/** Lo que enviaron las mesas de la ronda en juego. Sin la migración no existe: `undefined`. */
export async function loadTableReports(tournamentId: string): Promise<TableReport[] | undefined> {
  const db = await loadSupabase();
  if (!db) return undefined;
  const { data, error } = await db.rpc('get_table_reports', { p_tournament_id: tournamentId });
  if (error?.code === 'PGRST202') return undefined;
  if (error) throw error;
  return list(data).map((row) => ({
    podId: String(row.podId),
    reporter: row.reporter ? String(row.reporter) : undefined,
    finishedAt: String(row.finishedAt),
    reportedAt: String(row.reportedAt),
    corrected: Boolean(row.corrected),
    status: row.status === 'used' ? 'used' : 'pending',
    results: list(row.results).map((result) => ({
      playerId: String(result.playerId),
      points: Number(result.points),
      kills: Number(result.kills),
      firstBlood: Boolean(result.firstBlood),
      outcome: result.outcome as ResultOutcome,
      winMethod: isWinMethod(result.winMethod) ? result.winMethod : undefined,
    })),
  }));
}

/** Marca un envío como usado o descartado. Si la mesa mandó otro mientras tanto, no cambia nada. */
export async function reviewTableReport(
  { podId, reportedAt }: Pick<TableReport, 'podId' | 'reportedAt'>,
  status: 'used' | 'discarded',
) {
  const db = await loadSupabase();
  if (!db) return;
  const { error } = await db.rpc('review_table_report', {
    p_pod_id: podId,
    p_reported_at: reportedAt,
    p_status: status,
  });
  if (error) throw error;
}
