import { useState, type FormEvent } from 'react';
import { Pencil, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PlayerDeckTag } from '@/components/decks/PlayerDeckTag';
import { Avatar } from '@/components/ui/Avatar';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { field, primary } from '@/components/ui/classes';
import type { Player, Tournament } from '@/domain/types';
import { AccountPrompt } from '@/features/trial/components/AccountPrompt';
import { TrialGroup } from '@/features/trial/components/TrialGroup';
import { TRIAL_LIMITS } from '@/features/trial/trialTournament';

/** Sección Jugadores: la misma lista de un torneo real, con los nombres que se quieran poner. */
export function TrialPlayers({
  tournament,
  onRename,
  onNewGroup,
}: {
  tournament: Tournament;
  /** Devuelve el motivo si el nombre no sirve. */
  onRename: (playerId: string, name: string) => string | undefined;
  /** Empieza la prueba de nuevo con otras personas. */
  onNewGroup: (names: string[]) => void;
}) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState<Player>();
  const [error, setError] = useState<string>();
  const [grouping, setGrouping] = useState(false);
  const closeEditor = () => {
    setEditing(undefined);
    setError(undefined);
  };
  const rename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing) return;
    const reason = onRename(editing.id, String(new FormData(event.currentTarget).get('name')));
    if (reason) setError(reason);
    else closeEditor();
  };
  return (
    <section className="players-ledger">
      <header>
        <Button
          type="button"
          className={primary}
          aria-haspopup="dialog"
          onClick={() => setGrouping(true)}
        >
          <Users size={16} aria-hidden />
          {t('landing.trial.group.action')}
        </Button>
      </header>
      <div className="players-ledger__sheet">
        <div className="players-ledger__top">
          <strong>{t('app.tournament.activeCount', { count: tournament.players.length })}</strong>
        </div>
        <div className="players-ledger__list trial-players__list">
          {tournament.players.map((player) => (
            <article key={player.id} className="player-slip">
              <Avatar name={player.name} className="player-slip__avatar" />
              <div>
                <strong>{player.name}</strong>
                <PlayerDeckTag deck={player.deck} />
              </div>
              <ActionMenu
                label={t('app.common.optionsFor', { name: player.name })}
                className="app-button app-button--icon app-button--quiet"
                actions={[
                  {
                    label: t('app.common.edit'),
                    icon: Pencil,
                    onSelect: () => setEditing(player),
                  },
                ]}
              />
            </article>
          ))}
        </div>
        <div className="trial-players__limit">
          <AccountPrompt>
            {t('landing.trial.playersLocked', { count: TRIAL_LIMITS.players })}
          </AccountPrompt>
        </div>
      </div>
      {editing && (
        <Modal
          title={t('app.tournament.editPlayer')}
          description={t('app.tournament.updatePlayer')}
          onClose={closeEditor}
        >
          <form className="space-y-4" noValidate onSubmit={rename}>
            <label className="block text-sm">
              {t('app.common.name')}
              <input
                autoFocus
                name="name"
                defaultValue={editing.name}
                className={field}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'trial-player-error' : undefined}
                onInput={() => setError(undefined)}
              />
            </label>
            {error && (
              <p id="trial-player-error" className="app-field-error" role="alert">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                className="app-button app-button--secondary"
                onClick={closeEditor}
              >
                {t('app.common.cancel')}
              </Button>
              <Button className={primary}>{t('app.common.save')}</Button>
            </div>
          </form>
        </Modal>
      )}
      {grouping && (
        <TrialGroup
          names={tournament.players.map((player) => player.name)}
          format={tournament.format}
          onClose={() => setGrouping(false)}
          onSubmit={onNewGroup}
        />
      )}
    </section>
  );
}
