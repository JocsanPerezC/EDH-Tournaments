import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Avatar } from '@/components/ui/Avatar';
import { FieldError } from '@/components/ui/FieldError';
import { fieldErrorProps } from '@/components/ui/fieldA11y';
import { NICKNAME_MAX_LENGTH } from '@/lib/account/userProfile';

/** El apodo junto a su foto (o su inicial), como lo verán los demás. */
export function SetupNickname({
  initial,
  avatarUrl,
  error,
  onChange,
}: {
  initial: string;
  avatarUrl?: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  const [nickname, setNickname] = useState(initial);
  return (
    <div>
      <div className="setup-nickname">
        <Avatar name={nickname} src={avatarUrl} className="setup-nickname__avatar" />
        <label>
          {t('app.common.nickname')}
          <input
            required
            name="nickname"
            autoComplete="off"
            maxLength={NICKNAME_MAX_LENGTH}
            value={nickname}
            onChange={(event) => {
              setNickname(event.target.value);
              onChange(event.target.value);
            }}
            {...fieldErrorProps('nickname-error', error, 'nickname-help')}
            className="app-field"
          />
        </label>
      </div>
      <FieldError id="nickname-error" error={error} />
      <p id="nickname-help" className="account-setup__help">
        {t('app.auth.nicknameSeen')}
      </p>
    </div>
  );
}
