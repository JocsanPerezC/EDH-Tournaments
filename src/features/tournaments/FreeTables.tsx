import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Pencil, Plus } from 'lucide-react';
import { ConfirmModal } from '@/components/feedback/ConfirmModal';
import { FinishedTables } from '@/components/tournament/FinishedTables';
import { freeNote } from '@/components/tournament/freeTablesCopy';
import { PodCard } from '@/components/tournament/PodCard';
import { PairFaces } from '@/components/tournament/PairFaces';
import { playerNames } from '@/components/tournament/playerNames';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { Modal } from '@/components/ui/modal';
import { showToast } from '@/components/ui/toast';
import { canArmTable, freeTeams, nextTableNumber, playingTables } from '@/domain/freeTables';
import { matchPartners, pairsMode, podSides, unpairedPlayers } from '@/domain/pairs';
import { lastOutcomePoints } from '@/domain/podEntry';
import { reportState, type TableReport } from '@/domain/tableReport';
import type { Round, Tournament } from '@/domain/types';
import { enabledWinMethods } from '@/domain/winMethods';
import { ArmTableModal } from '@/features/tournaments/components/ArmTableModal';
import { FreeTablesMenu } from '@/features/tournaments/components/FreeTablesMenu';
import { PlayingTable } from '@/features/tournaments/components/PlayingTable';
import { useTableReports } from '@/features/tournaments/useTableReports';
import i18n from '@/i18n';
import { supabaseConfigured } from '@/lib/supabase/client';
import { useUnsavedWarning } from '@/lib/useUnsavedWarning';
import { useTournaments } from '@/state/TournamentContext';

/** La hora, cada medio minuto: basta para decir cuánto lleva esperando cada quien. */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

/** Mesas de un torneo sin rondas: quiénes están libres, las que se juegan y las terminadas. */
export function FreeTables({ tournament }: { tournament: Tournament }) {
  const { armTable, cancelTable } = useTournaments();
  const now = useNow();
  // `?armar`: desde el Resumen o el Inicio se llega con la ventana abierta.
  const [search, setSearch] = useSearchParams();
  const [cancelling, setCancelling] = useState<Round>();
  const [correcting, setCorrecting] = useState<Round>();
  /** Mesas con el formulario a la vista. Siguen ahí hasta que el resultado queda guardado. */
  const [open, setOpen] = useState<string[]>([]);
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  useUnsavedWarning(Object.values(dirty).some(Boolean));

  const finished = tournament.status === 'finalizado';
  const playing = playingTables(tournament);
  const mode = pairsMode(tournament);
  const inPairs = mode === 'fixed';
  const free = freeTeams(tournament);
  const unpaired = inPairs && !finished ? unpairedPlayers(tournament).length : 0;
  const names = Object.fromEntries(tournament.players.map((player) => [player.id, player.name]));
  const players = Object.fromEntries(tournament.players.map((player) => [player.id, player]));
  const canArm = canArmTable(tournament);
  const arming = search.has('armar') && canArm;
  const setArming = (on: boolean) => setSearch(on ? { armar: '' } : {}, { replace: true });

  const { reports, review } = useTableReports(
    tournament.id,
    supabaseConfigured && !finished && playing.length > 0,
  );
  const reportOf = (round: Round) => {
    const [pod] = round.pods;
    const report = reports.find((item) => item.podId === pod.id);
    const sides = report && podSides(tournament, pod);
    return sides ? { ...report, results: matchPartners(report.results, sides) } : report;
  };
  // La mesa que ya envió su resultado se abre sola para confirmarlo.
  const sent = playing
    .filter((round) => reportState(tournament, round.pods[0], reportOf(round)) === 'waiting')
    .map((round) => round.id)
    .filter((id) => !open.includes(id));
  if (sent.length) setOpen([...open, ...sent]);
  const close = (roundId: string) => setOpen((ids) => ids.filter((id) => id !== roundId));
  const shown = tournament.rounds
    .filter((round) => playing.includes(round) || open.includes(round.id))
    .sort((a, b) => a.pods[0].number - b.pods[0].number);

  const reviewReport = (round: Round, report: TableReport, status: 'used' | 'discarded') =>
    review(report, status).then(
      () => {
        if (status !== 'discarded') return;
        close(round.id);
        showToast(i18n.t('app.tournament.tableReport.discarded'));
      },
      () => {
        // Si la mesa ya se guardó con él, no hace falta avisar: deja de salir por ser igual.
        if (status === 'discarded')
          showToast(i18n.t('app.tournament.tableReport.discardFailed'), true);
      },
    );

  const podCard = (round: Round) => ({
    tournamentId: tournament.id,
    roundId: round.id,
    pod: round.pods[0],
    names,
    players,
    readOnly: finished,
    editable: true,
    roundStartedAt: round.startedAt,
    tracksKills: tournament.tracksKills !== false,
    tracksFirstBlood: tournament.tracksFirstBlood === true,
    winMethods: tournament.tracksWinMethod ? enabledWinMethods(tournament.winMethods) : [],
    format: tournament.format,
    sides: podSides(tournament, round.pods[0]),
    suggestedPoints: lastOutcomePoints(tournament.rounds.flatMap((item) => item.pods)),
    onDirtyChange: (value: boolean) =>
      setDirty((current) =>
        Boolean(current[round.id]) === value ? current : { ...current, [round.id]: value },
      ),
  });

  async function arm(playerIds: string[]) {
    const number = nextTableNumber(tournament);
    const error = await armTable(tournament.id, playerIds);
    if (error) return error;
    setArming(false);
    showToast(i18n.t('app.freeTables.armed', { number }));
    return undefined;
  }

  return (
    <section className="rounds-deck free-tables">
      <h2 className="sr-only">{i18n.t('app.freeTables.tables')}</h2>
      <div className="app-panel round-top">
        <p className="free-top__count">
          <strong>{i18n.t('app.freeTables.playing', { count: playing.length })}</strong>
          {!finished && (
            <span>
              {i18n.t(inPairs ? 'app.freeTables.pairs.free' : 'app.freeTables.free', {
                count: free.length,
              })}
            </span>
          )}
        </p>
        <div className="round-top__side">
          <div className="round-top__actions">
            {!finished && (
              <Button
                className={`${primary} rounds-deck__action`}
                disabled={!canArm}
                aria-describedby={canArm ? undefined : 'free-tables-need'}
                onClick={() => setArming(true)}
              >
                <Plus size={16} aria-hidden />
                {i18n.t('app.freeTables.arm')}
              </Button>
            )}
            <FreeTablesMenu publicSlug={tournament.publicSlug} inPairs={inPairs} />
          </div>
        </div>
      </div>
      {!finished && (
        <div className="app-panel free-block">
          <h3>{i18n.t('app.freeTables.freeTitle')}</h3>
          {free.length > 0 && (
            <ul className={`free-list${inPairs ? ' free-list--pairs' : ''}`}>
              {free.map((entry) => (
                <li key={entry.id} className="free-person">
                  <PairFaces players={entry.players} className="player-slip__avatar" />
                  <span>
                    <strong title={playerNames(entry.players)}>{playerNames(entry.players)}</strong>
                    <small>{freeNote(entry, now)}</small>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {!canArm && (
            <p id="free-tables-need" className="free-block__note">
              {i18n.t(
                !tournament.rounds.length
                  ? inPairs
                    ? 'app.freeTables.pairs.empty'
                    : mode
                      ? 'app.freeTables.fours.empty'
                      : 'app.freeTables.empty'
                  : !free.length && !unpaired
                    ? 'app.freeTables.noneFree'
                    : inPairs
                      ? 'app.freeTables.pairs.needTwo'
                      : mode
                        ? 'app.freeTables.fours.needFour'
                        : 'app.freeTables.needThree',
              )}
            </p>
          )}
          {unpaired > 0 && (
            <p className="free-block__note">
              {i18n.t('app.freeTables.pairs.unpaired', { count: unpaired })}{' '}
              <Link className="app-text-link" to={`/tournaments/${tournament.id}/players`}>
                {i18n.t('app.pairs.stepAction')}
              </Link>
            </p>
          )}
        </div>
      )}
      {shown.length > 0 && (
        <div className="rounds-deck__tables">
          {shown.map((round) =>
            open.includes(round.id) ? (
              <PodCard
                key={round.id}
                {...podCard(round)}
                onSaved={() => close(round.id)}
                onCancel={() => close(round.id)}
                report={reportOf(round)}
                onReview={(report, status) => void reviewReport(round, report, status)}
              />
            ) : (
              <PlayingTable
                key={round.id}
                round={round}
                names={names}
                players={players}
                onEnter={() => setOpen((ids) => [...ids, round.id])}
                onCancel={() => setCancelling(round)}
              />
            ),
          )}
        </div>
      )}
      <FinishedTables
        tournament={
          // La que se acaba de guardar todavía cierra su formulario arriba: no sale dos veces.
          open.length
            ? { ...tournament, rounds: tournament.rounds.filter((r) => !open.includes(r.id)) }
            : tournament
        }
        action={
          finished
            ? undefined
            : (round) => {
                const label = i18n.t('app.freeTables.correct', { number: round.pods[0].number });
                return (
                  <Button
                    variant="outline"
                    className="app-button app-button--secondary app-button--icon"
                    aria-label={label}
                    title={label}
                    onClick={() => setCorrecting(round)}
                  >
                    <Pencil size={18} aria-hidden />
                  </Button>
                );
              }
        }
      />
      {arming && (
        <ArmTableModal
          tournament={tournament}
          now={now}
          onArm={arm}
          onClose={() => setArming(false)}
        />
      )}
      {correcting && (
        <Modal
          title={i18n.t('app.freeTables.correctTitle', { number: correcting.pods[0].number })}
          onClose={() => setCorrecting(undefined)}
        >
          <PodCard
            {...podCard(tournament.rounds.find(({ id }) => id === correcting.id) ?? correcting)}
            startOpen
            onSaved={() => setCorrecting(undefined)}
          />
        </Modal>
      )}
      {cancelling && (
        <ConfirmModal
          title={i18n.t('app.freeTables.cancelTitle', { number: cancelling.pods[0].number })}
          description={i18n.t('app.freeTables.cancelDescription')}
          confirmLabel={i18n.t('app.freeTables.cancel')}
          destructive
          onClose={() => setCancelling(undefined)}
          onConfirm={() => {
            cancelTable(tournament.id, cancelling.id);
            showToast(i18n.t('app.freeTables.cancelled', { number: cancelling.pods[0].number }));
            setCancelling(undefined);
          }}
        />
      )}
    </section>
  );
}
