import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { field } from '@/components/ui/classes';

/** Si el torneo sale en Explorar. Privado conserva el enlace, el QR y el código. */
export function TournamentVisibilityField({
  listed,
  disabled,
  onChange,
}: {
  listed: boolean;
  disabled?: boolean;
  onChange: (listed: boolean) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <label>
      {t('app.eventFields.visibility')}
      <select
        className={field}
        value={listed ? 'public' : 'private'}
        disabled={disabled}
        aria-describedby={id}
        onChange={(event) => onChange(event.target.value === 'public')}
      >
        <option value="private">{t('app.eventFields.private')}</option>
        <option value="public">{t('app.eventFields.public')}</option>
      </select>
      <span className="venue-hint" id={id}>
        {t(listed ? 'app.createTournament.publicHint' : 'app.createTournament.privateHint')}
      </span>
    </label>
  );
}
