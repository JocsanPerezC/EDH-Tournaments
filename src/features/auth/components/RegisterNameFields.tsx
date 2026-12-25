import { field } from '@/components/ui/classes';
import { invalidField } from '@/features/auth/authFields';
import { LabelledField } from '@/features/auth/components/LabelledField';
import i18n from '@/i18n';
import { NAME_MAX_LENGTH, type AuthErrors } from '@/lib/account/authValidation';
import { NICKNAME_MAX_LENGTH } from '@/lib/account/userProfile';

/** Nombre y apodo, solo al crear la cuenta. */
export function RegisterNameFields({ errors }: { errors: AuthErrors }) {
  return (
    <div className="auth-welcome__names">
      <LabelledField name="name" label={i18n.t('app.common.name')} error={errors.name}>
        <input
          id="name"
          name="name"
          autoComplete="name"
          maxLength={NAME_MAX_LENGTH}
          className={`${field} auth-input`}
          placeholder={i18n.t('app.auth.yourName')}
          {...invalidField('name', errors.name)}
        />
      </LabelledField>
      <LabelledField name="nickname" label={i18n.t('app.common.nickname')} error={errors.nickname}>
        <input
          id="nickname"
          name="nickname"
          autoComplete="off"
          maxLength={NICKNAME_MAX_LENGTH}
          className={`${field} auth-input`}
          {...invalidField('nickname', errors.nickname)}
          aria-describedby={errors.nickname ? 'nickname-error nickname-help' : 'nickname-help'}
        />
      </LabelledField>
      <span id="nickname-help" className="block text-xs text-muted-foreground">
        {i18n.t('app.auth.nicknameHelp')}
      </span>
    </div>
  );
}
