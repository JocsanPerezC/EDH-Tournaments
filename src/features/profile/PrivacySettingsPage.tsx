import { LockKeyhole } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SettingsSection } from '@/features/profile/components/SettingsSection';
import { VisibilityField } from '@/features/profile/components/VisibilityField';
import { useAuth } from '@/state/AuthContext';

/** Configuración → Privacidad: quién ve el perfil de quien juega. */
export function PrivacySettingsPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  return (
    <SettingsSection icon={LockKeyhole} title={t('app.settings.privacy.title')}>
      {user && <VisibilityField profileId={user.id} />}
      <p className="settings-section__note">{t('app.settings.privacy.never')}</p>
    </SettingsSection>
  );
}
