import { Check, Dices, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/ui/FieldError';
import { fieldErrorProps } from '@/components/ui/fieldA11y';
import type { RegistrationRole } from '@/state/AuthContext';

const ROLES = [
  { role: 'player', icon: Dices, label: 'rolePlayer', description: 'rolePlayerDescription' },
  {
    role: 'organizer',
    icon: Trophy,
    label: 'roleOrganizer',
    description: 'roleOrganizerDescription',
  },
] as const;

/** Jugador u organizador, lado a lado. Empieza sin elegir: después no se puede cambiar. */
export function RoleChoice({
  value,
  error,
  onChange,
}: {
  value?: RegistrationRole;
  error?: string;
  onChange: (role: RegistrationRole) => void;
}) {
  const { t } = useTranslation();
  return (
    <fieldset className="role-choice">
      <legend>{t('app.auth.roleQuestion')}</legend>
      <div className="role-choice__options">
        {ROLES.map(({ role, icon: Icon, label, description }) => (
          <label key={role} className={role === value ? 'is-selected' : undefined}>
            <input
              className="sr-only"
              type="radio"
              name="role"
              value={role}
              checked={role === value}
              onChange={() => onChange(role)}
              {...fieldErrorProps('role-error', error, 'role-help')}
            />
            <Icon aria-hidden size={26} />
            <strong>{t(`app.auth.${label}`)}</strong>
            <span>{t(`app.auth.${description}`)}</span>
            <i aria-hidden>{role === value && <Check size={13} strokeWidth={3} />}</i>
          </label>
        ))}
      </div>
      <p id="role-help" className="account-setup__help">
        {t('app.auth.roleHelp')}
      </p>
      <FieldError id="role-error" error={error} />
    </fieldset>
  );
}
