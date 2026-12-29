import { useState } from 'react';
import {
  GalleryHorizontalEnd,
  Moon,
  SlidersHorizontal,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LanguageSelector } from '@/components/ui/LanguageSelector';
import { BackgroundField } from '@/features/profile/components/BackgroundField';
import { SettingsSection } from '@/features/profile/components/SettingsSection';
import { reduceMotionSetting, setReduceMotionSetting } from '@/lib/appearance/motion';
import { setTableCardsSetting, tableCardsSetting } from '@/lib/appearance/tableCards';
import { darkModeSetting, setDarkModeSetting } from '@/lib/appearance/theme';

/** Configuración → Preferencias: idioma y apariencia. Se guardan en este dispositivo. */
export function PreferencesPage() {
  const { t } = useTranslation();
  return (
    <SettingsSection icon={SlidersHorizontal} title={t('app.settings.preferences.title')}>
      <div className="settings-language">
        <h2>{t('app.settings.language.title')}</h2>
        <LanguageSelector align="start" buttonClassName="min-h-11 px-4 text-sm" />
      </div>
      <div className="new-tournament-form__switches house-rule__head">
        <Preference
          icon={Moon}
          name="darkMode"
          initial={darkModeSetting}
          save={setDarkModeSetting}
        />
        <Preference
          icon={Sparkles}
          name="reduceMotion"
          initial={reduceMotionSetting}
          save={setReduceMotionSetting}
        />
        <Preference
          icon={GalleryHorizontalEnd}
          name="tableCards"
          initial={tableCardsSetting}
          save={setTableCardsSetting}
        />
      </div>
      <BackgroundField />
    </SettingsSection>
  );
}

function Preference({
  icon: Icon,
  name,
  initial,
  save,
}: {
  icon: LucideIcon;
  name: 'darkMode' | 'reduceMotion' | 'tableCards';
  initial: () => boolean;
  save: (value: boolean) => void;
}) {
  const { t } = useTranslation();
  const [checked, setChecked] = useState(initial);
  return (
    <label className="tournament-rule tournament-rule--settings">
      <span className="tournament-rule__copy">
        <Icon aria-hidden />
        <span>
          <strong>{t(`app.settings.appearance.${name}`)}</strong>
          <small>{t(`app.settings.appearance.${name}Help`)}</small>
        </span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(event) => {
          setChecked(event.target.checked);
          save(event.target.checked);
        }}
      />
    </label>
  );
}
