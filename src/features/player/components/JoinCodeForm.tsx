import { useRef, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CODE_LENGTH, cleanCode, invitationFromLink } from '@/features/player/joinCode';

/**
 * Código en seis casillas. Es un solo campo transparente sobre ellas: así funcionan pegar,
 * borrar, el teclado del celular y los lectores de pantalla.
 */
export function JoinCodeForm({
  code,
  onCode,
  invalid,
  failure,
  busy = false,
  joined = false,
  onSubmit,
  onLink,
}: {
  code: string;
  onCode: (code: string) => void;
  /** Problema de lo escrito. */
  invalid?: string;
  /** Por qué no se pudo inscribir. */
  failure?: string;
  busy?: boolean;
  joined?: boolean;
  onSubmit: () => void;
  /** Pegaron el enlace completo de la invitación. */
  onLink: (link: string) => void;
}) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const error = invalid ?? failure;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (code.length < CODE_LENGTH) input.current?.focus();
    onSubmit();
  };
  return (
    <form className="join-ticket__form" noValidate onSubmit={submit}>
      <label htmlFor="join-code">{t('app.join.code')}</label>
      <div className={`join-code-cells${error ? ' is-invalid' : ''}`}>
        <input
          ref={input}
          id="join-code"
          name="token"
          value={code}
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          disabled={busy || joined}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'join-code-error' : undefined}
          onChange={({ target }) =>
            invitationFromLink(target.value)
              ? onLink(target.value)
              : onCode(cleanCode(target.value))
          }
          // El cursor no se ve: siempre se escribe al final.
          onSelect={({ currentTarget: field }) => {
            const end = field.value.length;
            if (field.selectionStart === field.selectionEnd && field.selectionStart !== end)
              field.setSelectionRange(end, end);
          }}
        />
        {Array.from({ length: CODE_LENGTH }, (_, index) => (
          <span
            key={index}
            aria-hidden="true"
            className={code[index] ? 'is-filled' : index === code.length ? 'is-current' : undefined}
          >
            {code[index]}
          </span>
        ))}
      </div>
      {error && (
        <div id="join-code-error" role="alert" className="join-ticket__error">
          <p>{error}</p>
          {!invalid && <small>{t('app.join.validationHelp')}</small>}
        </div>
      )}
      <Button
        disabled={busy || joined}
        type="submit"
        className={`app-button app-button--primary${joined ? ' join-submit--success' : ''}`}
      >
        {joined && <Check size={18} aria-hidden />}
        {t(joined ? 'app.join.success' : busy ? 'app.join.joining' : 'app.join.open')}
      </Button>
    </form>
  );
}
