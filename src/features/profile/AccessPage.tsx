import { useCallback, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { DeleteAccountModal } from '@/features/profile/components/DeleteAccountModal';
import { PasswordSection } from '@/features/profile/components/PasswordSection';
import { SettingsSection } from '@/features/profile/components/SettingsSection';
import { useAuth } from '@/state/AuthContext';

/** Configuración → Acceso y seguridad: correo, contraseña y eliminar la cuenta. */
export function AccessPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const closeDelete = useCallback(() => setDeleteOpen(false), []);
  if (!user) return null;
  const providers = Array.isArray(user.app_metadata?.providers)
    ? user.app_metadata.providers
    : [user.app_metadata?.provider];
  const isGoogleOnly = providers.includes('google') && !providers.includes('email');

  return (
    <SettingsSection icon={KeyRound} title={t('app.settings.access.title')}>
      <div className="space-y-4">
        <label className="block text-sm font-semibold">
          {t('app.common.email')}
          <input readOnly value={user.email ?? ''} className="app-field" />
        </label>
        <PasswordSection googleOnly={isGoogleOnly} />
        <section className="profile-danger-zone" aria-labelledby="delete-account-title">
          <div>
            <h2 id="delete-account-title">{t('app.profile.deleteTitle')}</h2>
            <p>{t('app.profile.deleteDescription')}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            className="app-button app-button--danger"
            onClick={() => setDeleteOpen(true)}
          >
            {t('app.profile.deleteAction')}
          </Button>
        </section>
      </div>
      {deleteOpen && <DeleteAccountModal onClose={closeDelete} />}
    </SettingsSection>
  );
}
