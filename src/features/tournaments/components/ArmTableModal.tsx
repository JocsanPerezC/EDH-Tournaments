import { useState } from 'react';
import { Check, LoaderCircle, Shuffle, Users } from 'lucide-react';
import { nameList, waitNote } from '@/components/tournament/freeTablesCopy';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { Modal } from '@/components/ui/modal';
import { SegmentedChoice } from '@/components/ui/SegmentedChoice';
import {
  alreadyMet,
  freePlayers,
  nextTableNumber,
  suggestTables,
  TABLE_SIZES,
  type TableSize,
} from '@/domain/freeTables';
import type { Tournament } from '@/domain/types';
import i18n from '@/i18n';

/** La mesa de cuatro es la habitual; con menos gente libre, la más grande que se pueda. */
const usualSize = (free: number): TableSize => (free >= 4 ? 4 : 3);

/** Elige quiénes se sientan en la próxima mesa, a partir de una sugerencia. */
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
  const free = freePlayers(tournament);
  const [size, setSize] = useState<TableSize>(() => usualSize(free.length));
  const [turn, setTurn] = useState(0);
  const [picked, setPicked] = useState(
    () => suggestTables(tournament, usualSize(free.length))[0] ?? [],
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  // Si alguien dejó de estar libre mientras la ventana estaba abierta, ya no cuenta.
  const chosen = picked.filter((id) => free.some(({ player }) => player.id === id));
  const missing = size - chosen.length;

  const suggest = (nextSize: TableSize, nextTurn: number) => {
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
  const names = new Map(tournament.players.map((player) => [player.id, player.name]));

  async function start() {
    setBusy(true);
    const problem = await onArm(chosen);
    if (!problem) return;
    setError(problem);
    setBusy(false);
  }

  return (
    <Modal
      title={i18n.t('app.freeTables.armTitle', { number: nextTableNumber(tournament) })}
      description={i18n.t('app.freeTables.armDescription')}
      onClose={onClose}
    >
      <div className="arm-table">
        <SegmentedChoice
          legend={i18n.t('app.freeTables.howMany')}
          value={String(size)}
          onChange={(value) => suggest(Number(value) as TableSize, 0)}
          options={TABLE_SIZES.filter((value) => value <= free.length).map((value) => ({
            value: String(value),
            label: String(value),
            icon: Users,
          }))}
        />
        <ul className="arm-table__list">
          {free.map((entry) => {
            const { player } = entry;
            const on = chosen.includes(player.id);
            const met = on ? alreadyMet(tournament, player.id, chosen) : [];
            return (
              <li key={player.id}>
                <label className={`free-person${on ? ' is-on' : ''}`}>
                  <Avatar
                    name={player.name}
                    src={player.avatarUrl}
                    className="player-slip__avatar"
                  />
                  <span>
                    <strong>{player.name}</strong>
                    <small>{waitNote(entry, now)}</small>
                    {met.length > 0 && (
                      <small>
                        {i18n.t('app.freeTables.metBefore', {
                          names: nameList(met.map((id) => names.get(id) ?? '')),
                        })}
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
                    onChange={() => toggle(player.id)}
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
                ? i18n.t('app.freeTables.missing', { count: missing })
                : i18n.t('app.freeTables.start')}
            </span>
          </Button>
        </div>
      </div>
    </Modal>
  );
}
