import { useState } from 'react';
import { Check, LoaderCircle, Shuffle, Users } from 'lucide-react';
import { nameList, waitNote } from '@/components/tournament/freeTablesCopy';
import { PairFaces } from '@/components/tournament/PairFaces';
import { playerNames } from '@/components/tournament/playerNames';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { Modal } from '@/components/ui/modal';
import { SegmentedChoice } from '@/components/ui/SegmentedChoice';
import {
  alreadyMet,
  freeTeams,
  nextTableNumber,
  seatTeams,
  suggestTables,
  teamOptions,
  usualTeams,
} from '@/domain/freeTables';
import type { Tournament } from '@/domain/types';
import i18n from '@/i18n';

/**
 * Elige quiénes se sientan en la próxima mesa, a partir de una sugerencia: personas o, con parejas
 * fijas, dos parejas.
 */
export function ArmTableModal({
  tournament,
  now,
  onArm,
  onClose,
}: {
  tournament: Tournament;
  now: number;
  /** Devuelve por qué no se pudo; sin nada, la mesa ya está en juego. */
  onArm: (playerIds: string[]) => Promise<string | undefined>;
  onClose: () => void;
}) {
  const free = freeTeams(tournament);
  const inPairs = tournament.fixedPairs === true;
  const options = teamOptions(tournament);
  const [size, setSize] = useState(() => usualTeams(tournament));
  const [turn, setTurn] = useState(0);
  const [picked, setPicked] = useState(
    () => suggestTables(tournament, usualTeams(tournament))[0] ?? [],
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  // Si alguien dejó de estar libre mientras la ventana estaba abierta, ya no cuenta.
  const chosen = picked.filter((id) => free.some((team) => team.id === id));
  const missing = size - chosen.length;

  const suggest = (nextSize: number, nextTurn: number) => {
    const groups = suggestTables(tournament, nextSize);
    setSize(nextSize);
    setTurn(nextTurn);
    setPicked(groups.length ? groups[nextTurn % groups.length] : []);
    setError(undefined);
  };
  const toggle = (id: string) => {
    setError(undefined);
    // Con la mesa llena, tocar a alguien más saca a quien se eligió primero.
    setPicked(
      chosen.includes(id) ? chosen.filter((item) => item !== id) : [...chosen, id].slice(-size),
    );
  };
  const names = new Map(free.map((team) => [team.id, playerNames(team.players)]));

  async function start() {
    setBusy(true);
    const problem = await onArm(seatTeams(tournament, chosen));
    if (!problem) return;
    setError(problem);
    setBusy(false);
  }

  return (
    <Modal
      title={i18n.t('app.freeTables.armTitle', { number: nextTableNumber(tournament) })}
      description={i18n.t(
        inPairs ? 'app.freeTables.pairs.armDescription' : 'app.freeTables.armDescription',
      )}
      onClose={onClose}
    >
      <div className="arm-table">
        {options.length > 1 && (
          <SegmentedChoice
            legend={i18n.t('app.freeTables.howMany')}
            value={String(size)}
            onChange={(value) => suggest(Number(value), 0)}
            options={options
              .filter((value) => value <= free.length)
              .map((value) => ({
                value: String(value),
                label: String(value),
                icon: Users,
              }))}
          />
        )}
        <ul className="arm-table__list">
          {free.map((entry) => {
            const { id } = entry;
            const on = chosen.includes(id);
            const met = on ? alreadyMet(tournament, id, chosen) : [];
            return (
              <li key={id}>
                <label className={`free-person${on ? ' is-on' : ''}`}>
                  <PairFaces players={entry.players} className="player-slip__avatar" />
                  <span>
                    <strong>{names.get(id)}</strong>
                    <small>{waitNote(entry, now)}</small>
                    {met.length > 0 && (
                      <small>
                        {i18n.t(
                          inPairs ? 'app.freeTables.pairs.metBefore' : 'app.freeTables.metBefore',
                          { names: nameList(met.map((other) => names.get(other) ?? '')) },
                        )}
                      </small>
                    )}
                  </span>
                  <span className="arm-table__check">
                    <Check size={15} strokeWidth={3.5} aria-hidden />
                  </span>
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={on}
                    onChange={() => toggle(id)}
                  />
                </label>
              </li>
            );
          })}
        </ul>
        <div className="arm-table__foot">
          {error && (
            <p className="app-field-error" role="alert">
              {error}
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            className="app-button app-button--secondary app-button--icon"
            aria-label={i18n.t('app.freeTables.another')}
            title={i18n.t('app.freeTables.another')}
            disabled={busy}
            onClick={() => suggest(size, turn + 1)}
          >
            <Shuffle size={18} aria-hidden />
          </Button>
          <Button
            type="button"
            className={primary}
            disabled={busy || missing > 0}
            onClick={() => void start()}
          >
            {busy && (
              <LoaderCircle size={16} className="action-feedback-button__loader" aria-hidden />
            )}
            <span aria-live="polite">
              {missing > 0
                ? i18n.t(inPairs ? 'app.freeTables.pairs.missing' : 'app.freeTables.missing', {
                    count: missing,
                  })
                : i18n.t('app.freeTables.start')}
            </span>
          </Button>
        </div>
      </div>
    </Modal>
  );
}
