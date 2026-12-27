import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { field, primary } from '@/components/ui/classes';
import { FieldError } from '@/components/ui/FieldError';
import { Modal } from '@/components/ui/modal';
import { FEEDBACK_KINDS, sendFeedback, type FeedbackKind } from '@/data/feedbackRepository';
import { isValidEmail, nameError, NAME_MAX_LENGTH } from '@/lib/account/authValidation';
import { useAuth } from '@/state/AuthContext';

type Errors = { name?: string; message?: string; email?: string; form?: string };

/** Formulario para mandar una idea, un problema o una pregunta, con o sin cuenta. */
export function FeedbackDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const id = useId();
  const [kind, setKind] = useState<FeedbackKind>('idea');
  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<'editing' | 'sending' | 'sent'>('editing');

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: Errors = {
      message: message.trim().length < 5 ? 'landing.feedback.messageShort' : undefined,
      name: user ? undefined : nameError(name),
      email: email.trim() && !isValidEmail(email) ? 'app.auth.errors.emailInvalid' : undefined,
    };
    setErrors(found);
    if (found.message || found.name || found.email) return;
    setStatus('sending');
    try {
      await sendFeedback(kind, message, name, email);
      setStatus('sent');
    } catch {
      setErrors({ form: 'landing.feedback.failed' });
      setStatus('editing');
    }
  }

  if (status === 'sent')
    return (
      <Modal
        key="sent"
        title={t('landing.feedback.thanks')}
        description={t(
          user || email.trim() ? 'landing.feedback.thanksReply' : 'landing.feedback.thanksText',
        )}
        onClose={onClose}
      >
        <Button type="button" className={primary} onClick={onClose}>
          {t('app.common.close')}
        </Button>
      </Modal>
    );

  return (
    <Modal
      key="form"
      title={t('landing.feedback.open')}
      description={t('landing.feedback.description')}
      onClose={onClose}
    >
      <form className="feedback-form" noValidate onSubmit={(event) => void submit(event)}>
        <fieldset>
          <legend>{t('landing.feedback.kind')}</legend>
          {FEEDBACK_KINDS.map((value) => (
            <label key={value}>
              <input
                type="radio"
                name={`${id}-kind`}
                checked={kind === value}
                onChange={() => setKind(value)}
              />
              <span>{t(`landing.feedback.kinds.${value}`)}</span>
            </label>
          ))}
        </fieldset>
        <div className="feedback-form__field">
          <label htmlFor={`${id}-message`}>{t('landing.feedback.message')}</label>
          <textarea
            id={`${id}-message`}
            className={field}
            rows={3}
            maxLength={1000}
            value={message}
            aria-invalid={Boolean(errors.message)}
            aria-describedby={errors.message ? `${id}-message-error` : undefined}
            onChange={(event) => {
              setMessage(event.target.value);
              setErrors((current) => ({ ...current, message: undefined }));
            }}
          />
          <FieldError id={`${id}-message-error`} error={errors.message} />
        </div>
        {user ? (
          <p>{t('landing.feedback.asAccount', { email: user.email })}</p>
        ) : (
          <div className="feedback-form__person">
            <div className="feedback-form__field">
              <label htmlFor={`${id}-name`}>{t('landing.feedback.name')}</label>
              <input
                id={`${id}-name`}
                className={field}
                autoComplete="name"
                maxLength={NAME_MAX_LENGTH}
                value={name}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? `${id}-name-error` : undefined}
                onChange={(event) => {
                  setName(event.target.value);
                  setErrors((current) => ({ ...current, name: undefined }));
                }}
              />
              <FieldError id={`${id}-name-error`} error={errors.name} />
            </div>
            <div className="feedback-form__field">
              <label htmlFor={`${id}-email`}>{t('landing.feedback.email')}</label>
              <input
                id={`${id}-email`}
                className={field}
                type="email"
                autoComplete="email"
                maxLength={254}
                value={email}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? `${id}-email-error` : `${id}-email-hint`}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setErrors((current) => ({ ...current, email: undefined }));
                }}
              />
              <small id={`${id}-email-hint`}>{t('landing.feedback.emailHint')}</small>
              <FieldError id={`${id}-email-error`} error={errors.email} />
            </div>
          </div>
        )}
        {errors.form && (
          <p className="app-inline-error" role="alert">
            {t(errors.form)}
          </p>
        )}
        <Button type="submit" className={primary} disabled={status === 'sending'}>
          {t(status === 'sending' ? 'landing.feedback.sending' : 'landing.feedback.send')}
        </Button>
      </form>
    </Modal>
  );
}
