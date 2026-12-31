import { useNavigate, useParams } from 'react-router-dom';
import { startTransition, useState, type FormEvent } from 'react';
import { useEventState } from '@/features/tournaments/useEventState';
import { Flag, RotateCcw, Trash2 } from 'lucide-react';
import { useTournaments } from '@/state/TournamentContext';
import { useAuth } from '@/state/AuthContext';
import { Button } from '@/components/ui/button';
import { TournamentImageSettings } from '@/features/tournaments/components/TournamentImageSettings';
import { TournamentVenueField } from '@/components/venues/TournamentVenueField';
import { showToast } from '@/components/ui/toast';
import { Notice } from '@/components/feedback/Notice';
import { ConfirmModal } from '@/components/feedback/ConfirmModal';
import i18n from '@/i18n';
import { FormatSelect } from '@/components/tournament/FormatSelect';
import { TournamentVisibilityField } from '@/features/tournaments/components/TournamentVisibilityField';
import { CompanionField } from '@/components/tournament/CompanionField';
import { companionLink } from '@/domain/companion';
import { HouseRulesFields, type HouseRules } from '@/components/tournament/HouseRulesFields';
import {
  TournamentSizeFields,
  type TournamentSize,
} from '@/components/tournament/TournamentSizeFields';
import { enabledWinMethods } from '@/domain/winMethods';
import { cleanTieBreakers, isDefaultTieBreakers } from '@/domain/tieBreakers';
import { hasStarted } from '@/domain/events';
import { playingTables } from '@/domain/freeTables';
import { pairsMode } from '@/domain/pairs';
import { cleanRuleTags, isBracket } from '@/domain/tournamentRules';

import { Current } from '@/features/tournaments/currentTournament';
import { field, primary } from '@/components/ui/classes';

export function Settings() {
  const tournament = Current();
  const { id } = useParams();
  const navigate = useNavigate();
  const { updateTournament, removeTournament } = useTournaments();
  const { isAdmin } = useAuth();
  const [message, setMessage] = useState('');
  const [companionError, setCompanionError] = useState(false);
  const [listed, setListed] = useState(tournament.isListed === true);
  const [finishing, setFinishing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const eventId = tournament.eventId;
  const eventState = useEventState(eventId);
  const canDelete = !eventId || Boolean(eventState?.ended);
  const [size, setSize] = useState<TournamentSize>({
    rounds: String(tournament.plannedRounds),
    maxPlayers: String(tournament.maxPlayers),
    maxTables: String(tournament.maxTables),
  });
  const [rules, setRules] = useState<HouseRules>({
    tracksKills: tournament.tracksKills !== false,
    tracksFirstBlood: tournament.tracksFirstBlood === true,
    tracksWinMethod: tournament.tracksWinMethod === true,
    winMethods: enabledWinMethods(tournament.winMethods),
    tieBreakers: cleanTieBreakers(tournament.tieBreakers),
    maxBracket: isBracket(tournament.maxBracket) ? tournament.maxBracket : null,
    ruleTags: cleanRuleTags(tournament.ruleTags),
  });
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const plannedRounds = Number(size.rounds);
    const maxPlayers = Number(size.maxPlayers);
    const maxTables = Number(size.maxTables);
    if (
      !Number.isInteger(plannedRounds) ||
      plannedRounds < tournament.rounds.length ||
      plannedRounds < 1
    )
      return setMessage(i18n.t('app.createTournament.invalidLimits'));
    if (
      !Number.isInteger(maxPlayers) ||
      maxPlayers < tournament.players.length ||
      !Number.isInteger(maxTables) ||
      maxTables < 1
    )
      return setMessage(i18n.t('app.createTournament.invalidLimits'));
    const companionUrl = companionLink(String(form.get('companionUrl') ?? ''));
    if (companionUrl === null) {
      setCompanionError(true);
      event.currentTarget.querySelector<HTMLElement>('[name=companionUrl]')?.focus();
      return;
    }
    updateTournament(id!, {
      name: String(form.get(eventId ? 'editionName' : 'name')).trim(),
      ...(!eventId &&
        form.has('venueId') && { venueId: String(form.get('venueId') ?? '') || null }),
      format: String(form.get('format')).trim(),
      plannedRounds,
      maxPlayers,
      maxTables,
      tracksKills: rules.tracksKills,
      tracksFirstBlood: rules.tracksFirstBlood,
      // Apagada solo se envía si la base ya conoce la columna (ver winMethodColumns).
      ...(rules.tracksWinMethod || tournament.tracksWinMethod !== undefined
        ? { tracksWinMethod: rules.tracksWinMethod, winMethods: rules.winMethods }
        : {}),
      // Igual con el bracket y las etiquetas: sin la columna, solo si se usan.
      ...(rules.maxBracket !== null ||
      rules.ruleTags.length > 0 ||
      tournament.maxBracket !== undefined ||
      tournament.ruleTags !== undefined
        ? { maxBracket: rules.maxBracket, ruleTags: rules.ruleTags }
        : {}),
      ...(!isDefaultTieBreakers(rules.tieBreakers) || tournament.tieBreakers !== undefined
        ? { tieBreakers: rules.tieBreakers }
        : {}),
      ...(companionUrl || tournament.companionUrl !== undefined ? { companionUrl } : {}),
      isPublic: tournament.eventId ? tournament.isPublic : true,
      ...(!eventId && (listed || tournament.isListed !== undefined) ? { isListed: listed } : {}),
    });
    setMessage('');
    showToast(i18n.t('app.tournament.settingsSaved'));
  }
  const canFinish =
    (!tournament.eventId || tournament.rounds.length > 0) &&
    (tournament.freeTables
      ? playingTables(tournament).length === 0
      : !tournament.rounds.some((round) => round.status !== 'completada'));
  return (
    <section className="settings-desk">
      <div className="min-w-0">
        <form onSubmit={save} className="settings-desk__form">
          {message && <Notice error>{message}</Notice>}
          <section className="settings-desk__section">
            <div className="settings-desk__fields">
              <label>
                {i18n.t('app.common.name')}
                <input
                  required
                  name={eventId ? 'editionName' : 'name'}
                  maxLength={eventId ? 120 : 80}
                  defaultValue={tournament.name}
                  className={field}
                />
                {eventId && <span className="venue-hint">{i18n.t('app.events.renameHint')}</span>}
              </label>
              <label>
                {i18n.t('app.createTournament.format')}
                {tournament.fixedPairs ? (
                  <>
                    <input name="format" readOnly value={tournament.format} className={field} />
                    <span className="venue-hint">{i18n.t('app.pairs.formatLocked')}</span>
                  </>
                ) : (
                  <FormatSelect key={tournament.id} name="format" initial={tournament.format} />
                )}
              </label>
              {/* Una jornada se publica con su evento. */}
              {!eventId && (
                <TournamentVisibilityField
                  listed={listed}
                  disabled={tournament.status === 'finalizado'}
                  onChange={setListed}
                />
              )}
              <CompanionField
                key={tournament.id + '-companion'}
                initial={tournament.companionUrl}
                inEvent={Boolean(eventId)}
                error={companionError}
                disabled={tournament.status === 'finalizado'}
                onInput={() => setCompanionError(false)}
              />
            </div>
            {!eventId && (
              <TournamentVenueField
                key={tournament.id}
                initial={tournament.venueId}
                ownerId={isAdmin ? tournament.ownerId : undefined}
                disabled={tournament.status === 'finalizado'}
              />
            )}
          </section>
          <section className="settings-desk__section" aria-labelledby="settings-size-title">
            <h3 id="settings-size-title">
              {i18n.t(
                tournament.freeTables ? 'app.freeTables.size' : 'app.tournament.settingsSize',
              )}
            </h3>
            <TournamentSizeFields
              freeTables={tournament.freeTables}
              pairs={pairsMode(tournament)}
              value={size}
              onChange={setSize}
              minimum={{
                rounds: Math.max(1, tournament.rounds.length),
                maxPlayers: Math.max(3, tournament.players.length),
              }}
              advisory
            />
          </section>
          <fieldset className="settings-desk__rules" disabled={tournament.status === 'finalizado'}>
            <legend>{i18n.t('app.createTournament.gameRules')}</legend>
            <HouseRulesFields
              freeTables={tournament.freeTables}
              value={rules}
              onChange={setRules}
              tieBreakersLocked={
                hasStarted(tournament) ? i18n.t('app.tieBreakers.locked') : undefined
              }
            />
          </fieldset>
          <div className="settings-desk__actions">
            <Button disabled={tournament.status === 'finalizado'} className={primary}>
              {i18n.t('app.tournament.saveChanges')}
            </Button>
          </div>
        </form>
      </div>
      <TournamentImageSettings tournament={tournament} />
      {/* Acciones poco frecuentes: van aparte y sin competir con «Guardar cambios». */}
      <aside className="settings-desk__closing" aria-labelledby="settings-closing-title">
        <h3 id="settings-closing-title">{i18n.t('app.tournament.settingsFinish')}</h3>
        <div>
          {tournament.status === 'finalizado' ? (
            <Button
              variant="outline"
              className="app-button app-button--secondary"
              onClick={() => {
                updateTournament(id!, { status: 'activo' });
                showToast(i18n.t('app.tournament.tournamentReopened'));
              }}
            >
              <RotateCcw size={16} aria-hidden />
              {i18n.t('app.tournament.reopenTournament')}
            </Button>
          ) : (
            <Button
              disabled={!canFinish}
              variant="outline"
              className="app-button app-button--secondary"
              aria-describedby={canFinish ? undefined : 'settings-finish-help'}
              onClick={() => setFinishing(true)}
            >
              <Flag size={16} aria-hidden />
              {i18n.t('app.tournament.finishTournament')}
            </Button>
          )}
          {!canFinish && tournament.status !== 'finalizado' && (
            <p id="settings-finish-help">
              {i18n.t(
                tournament.freeTables
                  ? 'app.freeTables.finishBlocked'
                  : 'app.tournament.settingsFinishHelp',
              )}
            </p>
          )}
        </div>
        {/* Eliminar vive aquí y no en la tarjeta del panel: es la acción más grave y la menos usada. */}
        <div>
          <Button
            variant="outline"
            className="app-button app-button--danger"
            disabled={!canDelete}
            aria-describedby={canDelete ? undefined : 'settings-delete-help'}
            onClick={() => setDeleting(true)}
          >
            <Trash2 size={16} aria-hidden />
            {i18n.t('app.tournament.deleteTitle')}
          </Button>
          {!canDelete && <p id="settings-delete-help">{i18n.t('app.events.deleteHelp')}</p>}
        </div>
      </aside>
      {finishing && (
        <ConfirmModal
          title={i18n.t('app.tournament.finishTournament')}
          description={i18n.t(
            tournament.freeTables ? 'app.freeTables.finishHelp' : 'app.tournament.finishHelp',
          )}
          confirmLabel={i18n.t('app.tournament.finishTournament')}
          destructive
          onClose={() => setFinishing(false)}
          onConfirm={() => {
            updateTournament(id!, { status: 'finalizado' });
            showToast(i18n.t('app.tournament.tournamentFinished'));
            setFinishing(false);
          }}
        />
      )}
      {deleting && (
        <ConfirmModal
          title={i18n.t('app.tournament.deleteTitle')}
          description={i18n.t('app.tournament.deleteDescription', { name: tournament.name })}
          confirmLabel={i18n.t('app.tournament.deleteTitle')}
          destructive
          onClose={() => setDeleting(false)}
          onConfirm={() => {
            setDeleting(false);
            // La navegación del router es una transición: el borrado va en la misma, para que la
            // pantalla del torneo no llegue a mostrar "no encontrado". El aviso de éxito sale
            // solo si la base confirmó el borrado; si falla, se ve el motivo.
            startTransition(() => {
              navigate('/dashboard/tournaments', { replace: true });
              void removeTournament(id!).then((deleted) => {
                if (deleted) showToast(i18n.t('app.tournament.tournamentDeleted'));
              });
            });
          }}
        />
      )}
    </section>
  );
}
