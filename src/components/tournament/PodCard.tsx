import { formatDuration, parseDuration, podDuration } from '@/domain/timing';
import { useContext, useEffect, useEffectEvent, useRef, useState, type FormEvent } from 'react';
import { Check, Equal, LoaderCircle, Pencil, RotateCcw, Smartphone, Undo2 } from 'lucide-react';
import { TournamentContext } from '@/state/TournamentContext';
import type { Player, Pod, ResultOutcome } from '@/domain/types';
import { DEFAULT_FORMAT, winnerCounts } from '@/domain/formats';
import { isWinMethod, type WinMethod } from '@/domain/winMethods';
import {
  drawOutcomes,
  maxKills,
  podEntryErrors,
  quickResult,
  toggleWinner,
  type OutcomePoints,
  type PodEntryDraft,
  type PodEntryErrors,
} from '@/domain/podEntry';
import { podSaveError } from '@/domain/podSave';
import { reportState, reportedPod, type TableReport } from '@/domain/tableReport';
import { supabaseConfigured } from '@/lib/supabase/client';
import { WinMethodField } from '@/components/tournament/WinMethodField';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { Button } from '@/components/ui/button';
import { showToast } from '@/components/ui/toast';
import { PodBoard } from '@/components/tournament/PodBoard';
import { PodEntryRows } from '@/components/tournament/PodEntryRows';
import { PodOptions } from '@/components/tournament/PodOptions';
import { PodTimeField } from '@/components/tournament/PodTimeField';
import { TableReportNote, TableReportView } from '@/components/tournament/TableReportView';
import i18n from '@/i18n';
import { primary } from '@/components/ui/classes';

const entriesOf = (pod: Pod): Record<string, PodEntryDraft> =>
  Object.fromEntries(
    pod.playerIds.map((playerId) => {
      const saved = pod.results?.find((item) => item.playerId === playerId);
      return [
        playerId,
        {
          outcome: saved?.outcome,
          points: String(saved?.points ?? 0),
          kills: String(saved?.kills ?? 0),
          autoPoints: !saved,
        },
      ];
    }),
  );

export function PodCard({
  tournamentId,
  roundId,
  pod,
  names,
  players,
  readOnly,
  editable,
  roundStartedAt,
  tracksKills = true,
  tracksFirstBlood = false,
  winMethods = [],
  format = DEFAULT_FORMAT,
  sides,
  suggestedPoints = {},
  onSave,
  onSaved,
  onDirtyChange,
  startOpen = false,
  onCancel,
  report,
  onReview,
}: {
  tournamentId: string;
  roundId: string;
  pod: Pod;
  names: Record<string, string>;
  /** Los participantes por id: ponen el comandante y la foto de cada asiento. */
  players?: Record<string, Player>;
  readOnly: boolean;
  editable: boolean;
  /** Inicio de la ronda: sin él no se puede medir ni editar el tiempo de la mesa. */
  roundStartedAt?: string;
  tracksKills?: boolean;
  tracksFirstBlood?: boolean;
  /** Formas de victoria habilitadas; vacío si el torneo no registra la forma de victoria. */
  winMethods?: WinMethod[];
  /** Formato del torneo: decide cuántas personas pueden ganar la mesa. */
  format?: string;
  /** Parejas fijas: los dos lados de la mesa (`podSides`), con un solo resultado cada uno. */
  sides?: string[][];
  /** Los puntos que se dieron la última vez por cada resultado: se ponen solos al elegirlo. */
  suggestedPoints?: OutcomePoints;
  /**
   * Guarda la mesa sin pasar por el estado de torneos (p. ej. el modo prueba). Devuelve el
   * mensaje para el aviso, igual que `savePod`.
   */
  onSave?: (pod: Pod) => string | undefined;
  /** Avisa que la mesa se guardó (p. ej. para quitar un error viejo de la pantalla). */
  onSaved?: () => void;
  /** Avisa si la mesa tiene cambios sin guardar (p. ej. para confirmar antes de cambiar de ronda). */
  onDirtyChange?: (dirty: boolean) => void;
  /** Abre el formulario aunque la mesa ya esté guardada. */
  startOpen?: boolean;
  /** Cierra el formulario sin guardar, donde la mesa puede verse sin él. */
  onCancel?: () => void;
  /** Lo que envió la mesa desde Life Counter, si envió algo. */
  report?: TableReport;
  /** La mesa se guardó con ese envío (`used`) o se descartó. */
  onReview?: (report: TableReport, status: 'used' | 'discarded') => void;
}) {
  const store = useContext(TournamentContext);
  const savePod = (next: Pod) =>
    onSave ? onSave(next) : store?.savePod(tournamentId, roundId, pod.id, next);
  // Con Supabase, "guardada" se dice cuando la base lo confirma, no al tocar Guardar.
  const tracksRemote = !onSave && supabaseConfigured;
  const remoteState = tracksRemote ? store?.podSaveState?.(pod.id) : undefined;
  const done = Boolean(pod.results?.length) && podSaveError({ tracksKills }, pod) === undefined;

  const [entries, setEntries] = useState<Record<string, PodEntryDraft>>(() => entriesOf(pod));
  const [errors, setErrors] = useState<Record<string, PodEntryErrors>>({});
  const [timeError, setTimeError] = useState(false);
  const [editingTime, setEditingTime] = useState(false);
  const [collapsed, setCollapsed] = useState(editable && done && !startOpen);
  const [awaitingConfirm, setAwaitingConfirm] = useState(false);
  // Resultado por jugador, para lo que «¿Quién ganó?» no describe (p. ej. una derrota y tres empates).
  const [perPlayer, setPerPlayer] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  // Se tocó algo de la mesa desde la última vez que se guardó.
  const [dirty, setDirty] = useState(false);
  // El envío que se está usando: al corregirlo, el formulario parte de él en vez de lo guardado.
  const [usedReport, setUsedReport] = useState<TableReport>();
  const [reportOpen, setReportOpen] = useState(false);
  const reported =
    editable && !readOnly && !usedReport
      ? reportState(
          { tracksKills, tracksFirstBlood, tracksWinMethod: winMethods.length > 0 },
          pod,
          report,
        )
      : undefined;
  // Si ya se escribió algo o la mesa está guardada, lo enviado no lo tapa: se abre con un toque.
  const showReport = reported === 'waiting' && !dirty ? true : Boolean(reported) && reportOpen;
  const source = usedReport ? reportedPod(pod, usedReport) : pod;
  const dirtyListener = useRef(onDirtyChange);
  dirtyListener.current = onDirtyChange;
  const successMessage = useRef('');
  const formRef = useRef<HTMLFormElement>(null);
  const savedFeedbackTimer = useRef<number | undefined>(undefined);
  const duration = podDuration({ startedAt: roundStartedAt }, source);
  const savedTime = duration !== undefined ? formatDuration(duration) : '';
  const winnersWithoutPoints = pod.playerIds
    .filter(
      (playerId) => entries[playerId]?.outcome === 'win' && !Number(entries[playerId]?.points || 0),
    )
    .map((playerId) => names[playerId]);
  const pointsMissing =
    winnersWithoutPoints.length > 0 &&
    (done || pod.playerIds.some((playerId) => Number(entries[playerId]?.points || 0) > 0));
  const outcomes = Object.fromEntries(
    pod.playerIds.map((playerId) => [playerId, entries[playerId]?.outcome]),
  );
  const winners = pod.playerIds.filter((playerId) => outcomes[playerId] === 'win');
  const counts = winnerCounts(format, pod.playerIds.length);
  const winnersComplete = counts.includes(winners.length);
  const maxWinners = Math.max(...counts);
  const quick = quickResult(pod.playerIds, outcomes, counts);
  const winnerNames = new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(
    winners.map((playerId) => names[playerId]),
  );
  const savedWinMethod = source.results?.find((item) => item.outcome === 'win')?.winMethod;
  const killsMax = maxKills(pod.playerIds.length);
  const hasErrors = Object.keys(errors).length > 0;
  const detailed =
    !sides &&
    (perPlayer || (!quick && pod.playerIds.some((playerId) => outcomes[playerId] !== undefined)));
  const pointsCopied = pod.playerIds.some(
    (playerId) => entries[playerId]?.autoPoints && Number(entries[playerId].points) > 0,
  );
  const missingWinner = !detailed && pod.playerIds.some((playerId) => errors[playerId]?.outcome);

  useEffect(
    () => () => {
      if (savedFeedbackTimer.current) window.clearTimeout(savedFeedbackTimer.current);
    },
    [],
  );

  useEffect(() => dirtyListener.current?.(dirty), [dirty]);
  useEffect(() => () => dirtyListener.current?.(false), []);

  const confirmSaved = (sent = usedReport) => {
    setDirty(false);
    showToast(successMessage.current);
    onSaved?.();
    if (sent) onReview?.(sent, 'used');
    setUsedReport(undefined);
    setCollapsed(true);
    setSavedFeedback(true);
    if (savedFeedbackTimer.current) window.clearTimeout(savedFeedbackTimer.current);
    savedFeedbackTimer.current = window.setTimeout(() => setSavedFeedback(false), 280);
  };

  // Espera la confirmación de Supabase: si falla, la mesa queda abierta con "Reintentar".
  const onConfirmed = useEffectEvent(() => confirmSaved());
  useEffect(() => {
    if (!awaitingConfirm || remoteState === 'saving') return;
    setAwaitingConfirm(false);
    if (remoteState === undefined) onConfirmed();
    else setCollapsed(false);
  }, [awaitingConfirm, remoteState]);

  const setEntry = (playerId: string, patch: Partial<PodEntryDraft>) => {
    setDirty(true);
    setEntries((current) => {
      const entry = { ...current[playerId], ...patch };
      if ('points' in patch) entry.autoPoints = false;
      else if ('outcome' in patch && entry.autoPoints)
        entry.points = String((patch.outcome && suggestedPoints[patch.outcome]) ?? 0);
      return { ...current, [playerId]: entry };
    });
    setErrors(({ [playerId]: playerErrors, ...rest }) => {
      if (!playerErrors) return rest;
      const next = { ...playerErrors };
      for (const key of Object.keys(patch)) delete next[key as keyof PodEntryErrors];
      return Object.keys(next).length ? { ...rest, [playerId]: next } : rest;
    });
  };
  const setOutcomes = (next: Record<string, ResultOutcome | undefined>) => {
    for (const playerId of pod.playerIds) setEntry(playerId, { outcome: next[playerId] });
  };

  const clearOutcomes = () => setOutcomes({});

  /** Un toque marca a la pareja; otro, lo quita. */
  const toggleSide = (playerId: string) => {
    const side = sides!.find((ids) => ids.includes(playerId))!;
    if (outcomes[playerId] === 'win') clearOutcomes();
    else
      setOutcomes(
        Object.fromEntries(pod.playerIds.map((id) => [id, side.includes(id) ? 'win' : 'loss'])),
      );
  };

  const togglePerPlayer = () => {
    setPerPlayer(!detailed);
    // De vuelta a «¿Quién ganó?»: un resultado que esa forma no puede mostrar se elige de nuevo.
    if (detailed && !quick) clearOutcomes();
  };

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const nextErrors = podEntryErrors(entries, pod.playerIds, tracksKills);
    // Tiempo escrito por el organizador; vacío = se anota solo al guardar la mesa completa.
    const typedTime = String(form.get('tableTime') ?? '').trim();
    const typedDuration = typedTime ? parseDuration(typedTime) : undefined;
    const badTime = Boolean(typedTime) && typedDuration === undefined;
    setErrors(nextErrors);
    setTimeError(badTime);
    if (Object.keys(nextErrors).length || badTime) {
      // Después de pintar los errores: el foco va al primer campo marcado.
      window.setTimeout(() =>
        formElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    setEditingTime(false);
    const winMethod = form.get('winMethod');
    const next: Pod = {
      ...source,
      finishedAt:
        roundStartedAt && typedDuration !== undefined
          ? new Date(Date.parse(roundStartedAt) + typedDuration).toISOString()
          : typedTime
            ? source.finishedAt
            : undefined,
      results: pod.playerIds.map((playerId) => {
        const entry = entries[playerId];
        return {
          playerId,
          points: Number(entry.points),
          kills: tracksKills ? Number(entry.kills) : 0,
          firstBlood: tracksFirstBlood && form.get('firstBlood') === playerId,
          outcome: entry.outcome,
          winMethod:
            entry.outcome === 'win' && isWinMethod(winMethod)
              ? (winMethod as WinMethod)
              : undefined,
        };
      }),
    };
    submit(next);
  }

  /** Guarda la mesa; dice si se pudo enviar. */
  function submit(next: Pod, sent = usedReport) {
    const message = savePod(next) ?? i18n.t('app.tournament.results');
    const validationMessages = [
      i18n.t('app.messages.completeResults'),
      i18n.t('app.messages.completeResultsWithoutKills'),
      i18n.t('app.messages.outcomeRequired'),
    ];
    if (validationMessages.includes(message)) {
      showToast(message, true);
      return false;
    }
    successMessage.current = message;
    if (tracksRemote) setAwaitingConfirm(true);
    else confirmSaved(sent);
    return true;
  }

  /** Pasa a la mesa lo que se envió, para guardarlo o corregirlo. */
  const takeReport = (sent: TableReport) => {
    setUsedReport(sent);
    setReportOpen(false);
    setEntries(entriesOf(reportedPod(pod, sent)));
    setErrors({});
    setPerPlayer(false);
  };
  const confirmReport = (sent: TableReport) => {
    takeReport(sent);
    // Queda plegada mientras se guarda; si falla, se abre con «Reintentar».
    setCollapsed(submit(reportedPod(pod, sent), sent));
  };
  const editReport = (sent: TableReport) => {
    takeReport(sent);
    setDirty(true);
    setCollapsed(false);
  };

  const statusChip =
    remoteState === 'saving' ? (
      <span className="pod-status pod-status--saving" role="status">
        <LoaderCircle aria-hidden className="action-feedback-button__loader" />
        {i18n.t('app.tournament.saveStatus.saving')}
      </span>
    ) : showReport ? (
      <span className="pod-status pod-status--reported">
        <Smartphone aria-hidden />
        {i18n.t('app.tournament.tableReport.waiting')}
      </span>
    ) : editable && done && remoteState !== 'failed' ? (
      <span className="pod-status pod-status--done">
        <Check aria-hidden />
        {i18n.t('app.tournament.saveStatus.saved')}
      </span>
    ) : null;

  return (
    <div
      id={`pod-${pod.id}`}
      className={`game-table${
        showReport ? ' game-table--reported' : ''
      }${savedFeedback ? ' game-table--saved' : ''}`}
    >
      <div className="game-table__head">
        <h4>{i18n.t('app.common.table', { number: pod.number })}</h4>
        <div className="game-table__tools">
          {statusChip}
          {showReport && report && (
            <ActionMenu
              label={i18n.t('app.tournament.tableOptions', { number: pod.number })}
              className="app-button app-button--icon app-button--quiet"
              actions={[
                {
                  label: i18n.t('app.tournament.tableReport.discard'),
                  icon: Undo2,
                  onSelect: () => {
                    setReportOpen(false);
                    onReview?.(report, 'discarded');
                  },
                },
              ]}
            />
          )}
          {editable && !collapsed && !readOnly && !showReport && (
            <PodOptions
              number={pod.number}
              detailed={detailed}
              severalWinners={maxWinners > 1}
              onToggleDetailed={sides ? undefined : togglePerPlayer}
              onEditTime={roundStartedAt ? () => setEditingTime(true) : undefined}
              onCancel={onCancel}
            />
          )}
        </div>
      </div>
      {showReport && report && (
        <TableReportView
          report={report}
          pod={pod}
          names={names}
          players={players}
          roundStartedAt={roundStartedAt}
          tracksKills={tracksKills}
          tracksFirstBlood={tracksFirstBlood}
          showWinMethod={winMethods.length > 0}
          onConfirm={() => confirmReport(report)}
          onEdit={() => editReport(report)}
        />
      )}
      {reported && !showReport && (
        <TableReportNote saved={reported === 'different'} onOpen={() => setReportOpen(true)} />
      )}
      {(!editable || collapsed) && !showReport && duration !== undefined && (
        <p className="pod-time">
          {i18n.t('app.tournament.finishedIn', { time: formatDuration(duration) })}
        </p>
      )}
      {(!editable || collapsed) && !showReport && (
        <>
          <PodBoard
            pod={source}
            names={names}
            players={players}
            tracksKills={tracksKills}
            tracksFirstBlood={tracksFirstBlood}
            showWinMethod={winMethods.length > 0}
          />
          {editable && collapsed && (
            <Button
              type="button"
              variant="outline"
              disabled={readOnly || remoteState === 'saving'}
              className="app-button app-button--secondary app-button--icon pod-board__edit"
              aria-label={i18n.t('app.tournament.editPod')}
              title={i18n.t('app.tournament.editPod')}
              onClick={() => setCollapsed(false)}
            >
              <Pencil size={18} aria-hidden />
            </Button>
          )}
        </>
      )}
      {editable && !collapsed && (
        // Lo escrito se conserva mientras se mira lo que envió la mesa.
        <form
          key={usedReport?.reportedAt}
          style={showReport ? { display: 'none' } : undefined}
          ref={formRef}
          onSubmit={save}
          onChange={() => setDirty(true)}
          noValidate
          className="pod-form"
        >
          <PodEntryRows
            pod={source}
            names={names}
            players={players}
            entries={entries}
            errors={errors}
            killsMax={killsMax}
            tracksKills={tracksKills}
            tracksFirstBlood={tracksFirstBlood}
            detailed={detailed}
            winnerCounts={counts}
            missingWinner={missingWinner}
            sides={sides}
            onWin={(playerId) =>
              sides
                ? toggleSide(playerId)
                : setOutcomes(toggleWinner(pod.playerIds, outcomes, playerId, counts))
            }
            onChange={setEntry}
          />
          {!detailed && winners.length > 0 && winners.length < maxWinners && (
            <p className="pod-form__note" role="status">
              {winnersComplete
                ? i18n.t('app.tournament.teamHint')
                : i18n.t('app.tournament.winnersPending', { count: maxWinners - winners.length })}
            </p>
          )}
          {winMethods.length > 0 && winnersComplete && (
            <WinMethodField
              key={winners.join()}
              winnerName={winnerNames}
              winners={winners.length}
              methods={winMethods}
              defaultValue={savedWinMethod}
            />
          )}
          {winMethods.length > 0 && winners.length > 1 && !winnersComplete && detailed && (
            <p className="pod-form__note">{i18n.t('app.winMethods.oneWinnerOnly')}</p>
          )}
          {pointsCopied && (
            <p className="pod-form__note" role="status">
              {i18n.t('app.tournament.pointsCopied')}
            </p>
          )}
          {remoteState === 'failed' && (
            <div className="app-inline-error pod-form__failed" role="alert">
              <span>{i18n.t('app.tournament.saveStatus.failed')}</span>
              <Button
                type="button"
                variant="outline"
                className="app-button app-button--secondary"
                onClick={() => formRef.current?.requestSubmit()}
              >
                <RotateCcw size={15} aria-hidden />
                {i18n.t('app.tournament.saveStatus.retry')}
              </Button>
            </div>
          )}
          {hasErrors && !missingWinner && (
            <p className="app-field-error" role="alert">
              {i18n.t('app.tournament.entryErrorsSummary')}
            </p>
          )}
          {roundStartedAt && (
            <PodTimeField
              podId={pod.id}
              savedTime={savedTime}
              editing={editingTime}
              error={timeError}
              onInput={() => setTimeError(false)}
            />
          )}
          <div className="pod-form__footer">
            {/* Aviso, sin bloquear y junto a Guardar: ya hay puntos anotados y el ganador sigue en 0. */}
            {pointsMissing && (
              <p className="pod-form__note" role="status">
                {i18n.t('app.tournament.winWithoutPoints', {
                  names: winnersWithoutPoints.join(', '),
                })}
              </p>
            )}
            {!detailed && (
              <label className={`pod-draw${quick === 'draw' ? ' is-selected' : ''}`}>
                <input
                  className="sr-only"
                  type="radio"
                  name={`quick-${pod.id}`}
                  checked={quick === 'draw'}
                  onChange={() => setOutcomes(drawOutcomes(pod.playerIds))}
                  onClick={() => quick === 'draw' && clearOutcomes()}
                />
                <Equal size={15} aria-hidden />
                {i18n.t('app.tournament.quickDraw')}
              </label>
            )}
            <Button
              disabled={readOnly || remoteState === 'saving'}
              className={`${primary} pod-form__save`}
            >
              {remoteState === 'saving' ? (
                <>
                  <LoaderCircle size={16} className="action-feedback-button__loader" aria-hidden />
                  {i18n.t('app.tournament.saveStatus.saving')}
                </>
              ) : (
                i18n.t('app.tournament.saveTable', { number: pod.number })
              )}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
