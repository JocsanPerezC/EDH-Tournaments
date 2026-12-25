import { useState } from 'react';
import { Check, Circle, Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { field } from '@/components/ui/classes';
import { invalidField } from '@/features/auth/authFields';
import { LabelledField } from '@/features/auth/components/LabelledField';
import i18n from '@/i18n';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@/lib/account/authValidation';

/** Contraseña con botón para verla y, al crear la cuenta, el requisito que se marca al cumplirlo. */
export function PasswordField({
  name,
  label,
  error,
  isNew,
  showRequirement = false,
  visible: showPassword,
  onToggle,
}: {
  name: 'password' | 'confirmPassword';
  label: string;
  error?: string;
  /** Contraseña nueva (registro o restablecer), no la actual. */
  isNew: boolean;
  showRequirement?: boolean;
  visible: boolean;
  onToggle: () => void;
}) {
  const [value, setValue] = useState('');
  return (
    <LabelledField
      name={name}
      label={label}
      error={error}
      help={
        showRequirement ? (
          <span
            id="password-help"
            className={`auth-welcome__requirement${value.length >= PASSWORD_MIN_LENGTH ? ' is-met' : ''}`}
            aria-live="polite"
          >
            {value.length >= PASSWORD_MIN_LENGTH ? (
              <Check size={15} aria-hidden />
            ) : (
              <Circle size={15} aria-hidden />
            )}
            {i18n.t('app.auth.passwordRequirement')}
            <span className="sr-only">
              {i18n.t(
                value.length >= PASSWORD_MIN_LENGTH
                  ? 'app.auth.requirementMet'
                  : 'app.auth.requirementPending',
              )}
            </span>
          </span>
        ) : undefined
      }
    >
      <span className="auth-password relative mt-[0.4rem] block">
        <input
          id={name}
          name={name}
          maxLength={PASSWORD_MAX_LENGTH}
          type={showPassword ? 'text' : 'password'}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          onInput={showRequirement ? (event) => setValue(event.currentTarget.value) : undefined}
          className={`${field} auth-input pr-12`}
          // El margen de .app-field va en el contenedor para que el ojo quede centrado.
          style={{ marginTop: 0 }}
          {...invalidField(name, error)}
          aria-describedby={
            showRequirement
              ? error
                ? 'password-error password-help'
                : 'password-help'
              : error
                ? `${name}-error`
                : undefined
          }
        />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={
            showPassword ? i18n.t('app.auth.hidePassword') : i18n.t('app.auth.showPassword')
          }
          title={showPassword ? i18n.t('app.auth.hidePassword') : i18n.t('app.auth.showPassword')}
          className="auth-password__toggle absolute inset-y-0 right-0 h-auto w-11 px-0 text-muted-foreground hover:text-accent hover:shadow-none motion-safe:hover:translate-y-0"
          onClick={onToggle}
        >
          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
        </Button>
      </span>
    </LabelledField>
  );
}
