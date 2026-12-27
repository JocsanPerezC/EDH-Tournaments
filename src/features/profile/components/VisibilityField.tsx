import { useState } from 'react';
import { Globe, LockKeyhole, UsersRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { saveProfileVisibility } from '@/data/publicProfileRepository';
import { showToast } from '@/components/ui/toast';
import { PROFILE_VISIBILITIES, type ProfileVisibility } from '@/domain/publicProfile';
import { useProfileVisibility } from '@/lib/account/useProfileVisibility';

const icons = { private: LockKeyhole, friends: UsersRound, public: Globe };

/** Quién ve las estadísticas, el historial y los mazos. Se guarda al elegir. */
export function VisibilityField({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const [visibility, setVisibility] = useProfileVisibility(profileId);
  const [error, setError] = useState(false);

  const choose = async (next: ProfileVisibility) => {
    const previous = visibility;
    setVisibility(next);
    setError(false);
    try {
      await saveProfileVisibility(profileId, next);
      showToast(t('app.settings.privacy.saved'));
    } catch {
      setVisibility(previous);
      setError(true);
    }
  };

  return (
    <fieldset
      className="visibility-field"
      disabled={!visibility}
      aria-describedby={error ? 'visibility-error' : undefined}
    >
      <legend>{t('app.settings.privacy.who')}</legend>
      {PROFILE_VISIBILITIES.map((option) => {
        const Icon = icons[option];
        return (
          <label key={option}>
            <input
              type="radio"
              name="visibility"
              checked={visibility === option}
              onChange={() => void choose(option)}
            />
            <Icon aria-hidden="true" />
            <span>
              <strong>{t(`app.settings.privacy.options.${option}`)}</strong>
              <small>{t(`app.settings.privacy.help.${option}`)}</small>
            </span>
          </label>
        );
      })}
      {error && (
        <p id="visibility-error" role="alert" className="app-field-error">
          {t('app.settings.privacy.failed')}
        </p>
      )}
    </fieldset>
  );
}
