import { useId, useRef, useState, type FormEvent } from 'react';
import { insertPlayers } from '@/data/tournamentRepository';
import { type Tournament, uid } from '@/domain/types';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { showToast } from '@/components/ui/toast';
import i18n from '@/i18n';
import { field, primary } from '@/components/ui/classes';
import { errorText } from '@/features/admin/playerMutations';

/** Alta de un jugador manual: torneo y nombre, con el motivo de cada error junto a su campo. */
export function CreatePlayerModal({
  tournaments,
  initialTournamentId,
  insert,
  onClose,
  onCreated,
}: {
  tournaments: Tournament[];
  initialTournamentId: string;
  insert: typeof insertPlayers;
  onClose: () => void;
  onCreated: () => Promise<void>;
}) {
  const [tournamentId, setTournamentId] = useState(initialTournamentId);
  const [name, setName] = useState('');
  const [errors, setErrors] = useState<{ tournament?: string; name?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const tournamentRef = useRef<HTMLSelectElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const ids = { tournament: useId(), name: useId(), tournamentError: useId(), nameError: useId() };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const tournament = tournaments.find((item) => item.id === tournamentId);
    const trimmed = name.trim();
    const next = {
      tournament: tournament ? undefined : i18n.t('app.admin.players.tournamentRequired'),
      name: trimmed ? undefined : i18n.t('app.admin.players.nameRequired'),
    };
    setErrors(next);
    if (next.tournament) return tournamentRef.current?.focus();
    if (next.name || !tournament) return nameRef.current?.focus();
    setBusy(true);
    try {
      await insert(tournament.id, [
        { id: uid(), name: trimmed, active: true, tieBreaker: tournament.players.length + 1 },
      ]);
      await onCreated();
      showToast(i18n.t('app.admin.players.created', { name: trimmed }));
      onClose();
    } catch (reason) {
      setErrors({ form: errorText(reason, i18n.t('app.admin.players.createFailed')) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={i18n.t('app.admin.players.create')}
      description={i18n.t('app.admin.players.createDescription')}
      onClose={onClose}
    >
      <form className="grid gap-4" noValidate onSubmit={(event) => void submit(event)}>
        <div>
          <label htmlFor={ids.tournament} className="text-sm font-semibold">
            {i18n.t('app.admin.tournaments.tournament')}
          </label>
          <select
            ref={tournamentRef}
            id={ids.tournament}
            className={field}
            value={tournamentId}
            aria-invalid={Boolean(errors.tournament)}
            aria-describedby={errors.tournament ? ids.tournamentError : undefined}
            onChange={(event) => setTournamentId(event.target.value)}
          >
            <option value="">{i18n.t('app.admin.players.selectTournament')}</option>
            {tournaments.map((tournament) => (
              <option key={tournament.id} value={tournament.id}>
                {tournament.name}
              </option>
            ))}
          </select>
          {errors.tournament && (
            <p id={ids.tournamentError} className="app-field-error">
              {errors.tournament}
            </p>
          )}
        </div>
        <div>
          <label htmlFor={ids.name} className="text-sm font-semibold">
            {i18n.t('app.admin.players.playerName')}
          </label>
          <input
            ref={nameRef}
            id={ids.name}
            className={field}
            value={name}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? ids.nameError : undefined}
            onChange={(event) => setName(event.target.value)}
          />
          {errors.name && (
            <p id={ids.nameError} className="app-field-error">
              {errors.name}
            </p>
          )}
        </div>
        {errors.form && (
          <p role="alert" className="app-inline-error">
            {errors.form}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            className="app-button app-button--secondary"
            onClick={onClose}
          >
            {i18n.t('app.common.cancel')}
          </Button>
          <Button type="submit" disabled={busy} className={primary}>
            {i18n.t('app.admin.players.create')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
