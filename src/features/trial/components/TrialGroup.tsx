import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { field, primary } from '@/components/ui/classes';
import { groupError, namesFrom, TRIAL_LIMITS } from '@/features/trial/trialTournament';

/** Cambia a todo el grupo de una vez, un nombre por línea. La prueba empieza de nuevo. */
export function TrialGroup({
  names,
  format,
  onSubmit,
  onClose,
}: {
  names: string[];
  format: string;
  onSubmit: (names: string[]) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [error, setError] = useState<ReturnType<typeof groupError>>();
  const limits = { min: TRIAL_LIMITS.minPlayers, max: TRIAL_LIMITS.players };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = namesFrom(String(new FormData(event.currentTarget).get('names')));
    const reason = groupError(next, format);
    setError(reason);
    if (reason) event.currentTarget.querySelector('textarea')?.focus();
    else onSubmit(next);
  };
  return (
    <Modal
      title={t('landing.trial.group.action')}
      description={t('landing.trial.group.description', limits)}
      onClose={onClose}
    >
      <form className="space-y-4" noValidate onSubmit={submit}>
        <textarea
          name="names"
          rows={8}
          defaultValue={names.join('\n')}
          className={field}
          aria-label={t('app.tournament.players')}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'trial-group-error' : undefined}
          onInput={() => setError(undefined)}
        />
        {error && (
          <p id="trial-group-error" className="app-field-error" role="alert">
            {t(`landing.trial.group.${error}`, limits)}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            className="app-button app-button--secondary"
            onClick={onClose}
          >
            {t('app.common.cancel')}
          </Button>
          <Button className={primary}>{t('landing.trial.group.submit')}</Button>
        </div>
      </form>
    </Modal>
  );
}
