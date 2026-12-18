import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useAuth } from '@/state/AuthContext';
import {
  invitationReturnPath,
  savedInvitationReturnPath,
} from '@/lib/account/invitationReturnPath';
import {
  ArrowLeft,
  Check,
  Circle,
  Crown,
  Dices,
  Eye,
  EyeOff,
  LoaderCircle,
  Trophy,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GoogleAuthButton } from '@/features/auth/components/GoogleAuthButton';
import {
  TurnstileCaptcha,
  type TurnstileCaptchaHandle,
} from '@/features/auth/components/TurnstileCaptcha';
import { Notice } from '@/components/feedback/Notice';
import { FieldError } from '@/components/ui/FieldError';
import i18n from '@/i18n';
import { currentLegalConsent } from '@/lib/account/legal';
import { NICKNAME_MAX_LENGTH, normalizeNickname } from '@/lib/account/userProfile';
import {
  authErrorFromServer,
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  validateAuth,
  type AuthErrors,
  type AuthField,
  type AuthValues,
} from '@/lib/account/authValidation';

import { Layout } from '@/components/layout/Layout';
import { field, panel, primary } from '@/components/ui/classes';
import '@/styles/auth.css';

const FIELD_ORDER: AuthField[] = [
  'name',
  'nickname',
  'email',
  'password',
  'confirmPassword',
  'legalConsent',
];
const recoveryRequestKey = 'torneos-tcg.password-recovery.request';
const recoveryOpenedKey = 'torneos-tcg.password-recovery.opened';
const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim();

function readValues(form: HTMLFormElement): AuthValues {
  const data = new FormData(form);
  const text = (name: string) => (data.has(name) ? String(data.get(name)) : undefined);
  return {
    name: text('name'),
    nickname: text('nickname'),
    email: text('email'),
    password: text('password'),
    confirmPassword: text('confirmPassword'),
    legalConsent: data.get('legalConsent') === 'on',
  };
}

export function Auth({ screen }: { screen: 'login' | 'register' | 'recovery' | 'reset' }) {
  const {
    configured,
    loading,
    user,
    signIn,
    signUp,
    resetPassword,
    updatePassword,
    isNicknameAvailable,
  } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const formRef = useRef<HTMLFormElement>(null);
  const captchaRef = useRef<TurnstileCaptchaHandle>(null);
  const [notice, setNotice] = useState('');
  const [errors, setErrors] = useState<AuthErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [passwordUpdated, setPasswordUpdated] = useState(false);
  const [recoveryRequestId, setRecoveryRequestId] = useState('');
  const [recoveryOpened, setRecoveryOpened] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [passwordValue, setPasswordValue] = useState('');
  const [legalAccepted, setLegalAccepted] = useState(false);
  const [captchaToken, setCaptchaToken] = useState('');
  const recovery = screen === 'recovery';
  const reset = screen === 'reset';
  const register = screen === 'register';
  const title = i18n.t(`app.auth.${screen}`);
  const requestedPath = searchParams.get('next');
  const returnPath =
    invitationReturnPath(requestedPath) ?? savedInvitationReturnPath() ?? '/dashboard';

  useEffect(() => {
    if (register && user) navigate(returnPath, { replace: true });
  }, [register, returnPath, user, navigate]);

  useEffect(() => {
    if (!passwordUpdated) return;
    const timer = window.setTimeout(() => navigate('/dashboard', { replace: true }), 1200);
    return () => window.clearTimeout(timer);
  }, [navigate, passwordUpdated]);

  useEffect(() => {
    if (!reset || !user) return;
    const requestId = localStorage.getItem(recoveryRequestKey);
    if (requestId) localStorage.setItem(recoveryOpenedKey, requestId);
  }, [reset, user]);

  useEffect(() => {
    if (!recovery || !recoveryRequestId) return;
    const markOpened = (requestId: string | null) => {
      if (requestId === recoveryRequestId) setRecoveryOpened(true);
    };
    markOpened(localStorage.getItem(recoveryOpenedKey));
    const onStorage = (event: StorageEvent) => {
      if (event.key === recoveryOpenedKey) markOpened(event.newValue);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [recovery, recoveryRequestId]);

  // La misma pantalla sirve para entrar, registrarse y recuperar: al cambiar, empieza limpia.
  const [currentScreen, setCurrentScreen] = useState(screen);
  if (currentScreen !== screen) {
    setCurrentScreen(screen);
    setErrors({});
    setSubmitted(false);
    setNotice('');
    setCaptchaToken('');
    setPasswordValue('');
    setShowPassword(false);
  }

  const showErrors = (next: AuthErrors) => {
    setErrors(next);
    const first = FIELD_ORDER.find((name) => next[name]);
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  };

  // Al salir de un campo se valida; después se actualiza al corregirlo.
  const recheck = (target: EventTarget, blur = false) => {
    const name = (target as HTMLInputElement).name as AuthField;
    if (!formRef.current || !FIELD_ORDER.includes(name)) return;
    if (!blur && !submitted && !errors[name]) return;
    const value = (target as HTMLInputElement).value;
    if ((recovery || reset) && !submitted && !errors[name] && !value) return;
    const next = validateAuth(screen, readValues(formRef.current));
    setErrors((current) => {
      const updated = { ...current, [name]: next[name], form: undefined };
      if (name === 'password' && current.confirmPassword)
        updated.confirmPassword = next.confirmPassword;
      return updated;
    });
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = readValues(event.currentTarget);
    setSubmitted(true);
    setNotice('');
    const found = validateAuth(screen, values);
    if (Object.keys(found).length) {
      showErrors(found);
      return;
    }
    setErrors({});
    if (turnstileSiteKey && !captchaToken) {
      showErrors({ form: 'app.auth.errors.captchaRequired' });
      return;
    }
    setBusy(true);
    const email = values.email?.trim() ?? '';
    try {
      if (recovery) {
        await resetPassword(email, captchaToken || undefined);
        const requestId = `${Date.now()}-${Math.random()}`;
        localStorage.setItem(recoveryRequestKey, requestId);
        localStorage.removeItem(recoveryOpenedKey);
        setRecoveryRequestId(requestId);
        setNotice(i18n.t('app.auth.recoverySent'));
      } else if (reset) {
        await updatePassword(values.password!);
        setPasswordUpdated(true);
      } else if (register) {
        const nickname = normalizeNickname(values.nickname!)!;
        const nicknameFree = await isNicknameAvailable(nickname);
        const taken: AuthErrors = nicknameFree ? {} : { nickname: 'app.auth.nicknameTaken' };
        if (Object.keys(taken).length) {
          showErrors(taken);
          return;
        }
        await signUp(
          values.name!.trim(),
          nickname,
          email,
          values.password!,
          currentLegalConsent,
          captchaToken || undefined,
        );
        navigate(returnPath, { replace: true });
      } else {
        await signIn(email, values.password!, captchaToken || undefined);
        navigate(returnPath);
      }
    } catch (error) {
      const mapped = authErrorFromServer(error, { concealAccountExistence: register });
      showErrors(
        Object.keys(mapped).length
          ? mapped
          : {
              form:
                error instanceof Error && error.message
                  ? error.message
                  : 'app.auth.operationFailed',
            },
      );
    } finally {
      setBusy(false);
      if (turnstileSiteKey) {
        setCaptchaToken('');
        captchaRef.current?.reset();
      }
    }
  }

  const invalid = (name: AuthField) =>
    errors[name]
      ? { 'aria-invalid': true as const, 'aria-describedby': `${name}-error` }
      : { 'aria-invalid': false as const };

  const labelled = (name: AuthField, label: string, input: ReactNode, help?: ReactNode) => (
    <div>
      <label htmlFor={name} className="block text-sm font-medium">
        {label}
      </label>
      {input}
      {help}
      <div aria-live="polite">
        <FieldError id={`${name}-error`} error={errors[name]} />
      </div>
    </div>
  );

  const passwordField = (name: 'password' | 'confirmPassword', label: string) =>
    labelled(
      name,
      label,
      <span className="auth-password relative mt-[0.4rem] block">
        <input
          id={name}
          name={name}
          maxLength={PASSWORD_MAX_LENGTH}
          type={showPassword ? 'text' : 'password'}
          autoComplete={register || reset ? 'new-password' : 'current-password'}
          onInput={
            register && name === 'password'
              ? (event) => setPasswordValue(event.currentTarget.value)
              : undefined
          }
          className={`${field} auth-input pr-12`}
          // El margen de .app-field va en el contenedor para que el ojo quede centrado.
          style={{ marginTop: 0 }}
          {...invalid(name)}
          aria-describedby={
            register && name === 'password'
              ? errors.password
                ? 'password-error password-help'
                : 'password-help'
              : errors[name]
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
          onClick={() => setShowPassword((value) => !value)}
        >
          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
        </Button>
      </span>,
      register && name === 'password' ? (
        <span
          id="password-help"
          className={`auth-welcome__requirement${passwordValue.length >= PASSWORD_MIN_LENGTH ? ' is-met' : ''}`}
          aria-live="polite"
        >
          {passwordValue.length >= PASSWORD_MIN_LENGTH ? (
            <Check size={15} aria-hidden />
          ) : (
            <Circle size={15} aria-hidden />
          )}
          {i18n.t('app.auth.passwordRequirement')}
          <span className="sr-only">
            {i18n.t(
              passwordValue.length >= PASSWORD_MIN_LENGTH
                ? 'app.auth.requirementMet'
                : 'app.auth.requirementPending',
            )}
          </span>
        </span>
      ) : undefined,
    );

  const consent = (
    <fieldset
      className={`auth-consent rounded-2xl border ${errors.legalConsent ? 'border-danger-text bg-secondary/40' : 'border-border bg-secondary/40'}`}
    >
      <legend className="sr-only">{i18n.t('app.legalConsent.title')}</legend>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 p-3 text-sm leading-5 text-foreground">
        <input
          name="legalConsent"
          checked={legalAccepted}
          onChange={(event) => {
            setLegalAccepted(event.target.checked);
            if (event.target.checked)
              setErrors((current) => ({ ...current, legalConsent: undefined }));
          }}
          type="checkbox"
          className="mt-1 size-4 accent-primary"
          {...invalid('legalConsent')}
        />
        <span>
          {i18n.t('app.auth.legalAgreement')}{' '}
          <Link to="/terms" target="_blank" rel="noreferrer" className="app-text-link">
            {i18n.t('app.auth.terms')}
          </Link>
          {i18n.t('app.auth.legalAgreementConnector')}
          <Link to="/privacy" target="_blank" rel="noreferrer" className="app-text-link">
            {i18n.t('app.auth.privacy')}
          </Link>
          {i18n.t('app.auth.legalAgreementSuffix')}
        </span>
      </label>
      <div aria-live="polite">
        <FieldError id="legalConsent-error" error={errors.legalConsent} />
      </div>
    </fieldset>
  );

  if (passwordUpdated) {
    return (
      <Layout showHeader={false} hideNavigation>
        <div className="mx-auto max-w-md text-center">
          <section className={panel}>
            <span className="text-4xl">✓</span>
            <h1 className="mt-3 text-2xl font-black">{i18n.t('app.auth.passwordReset')}</h1>
            <p className="mt-3 text-muted-foreground">
              {i18n.t('app.auth.passwordResetDescription')}
            </p>
          </section>
        </div>
      </Layout>
    );
  }

  if (recoveryOpened) {
    return (
      <Layout showHeader={false} hideNavigation>
        <div className="mx-auto max-w-md text-center">
          <section className={panel}>
            <span className="text-4xl">✓</span>
            <h1 className="mt-3 text-2xl font-black">{i18n.t('app.auth.recoveryLinkOpened')}</h1>
            <p className="mt-3 text-muted-foreground">
              {i18n.t('app.auth.recoveryLinkOpenedDescription')}
            </p>
            <Button
              type="button"
              className={`${primary} mt-5 w-full`}
              onClick={() => window.close()}
            >
              {i18n.t('app.auth.closeTab')}
            </Button>
            <p className="mt-3 text-sm text-muted-foreground">{i18n.t('app.auth.closeTabHelp')}</p>
          </section>
        </div>
      </Layout>
    );
  }

  if (reset && configured && !loading && !user) {
    return (
      <Layout showHeader={false} hideNavigation>
        <div className="mx-auto max-w-md">
          <section className={panel}>
            <h1 className="text-2xl font-black">{title}</h1>
            <p className="mt-3 text-muted-foreground">{i18n.t('app.auth.invalidResetLink')}</p>
            <Button asChild className={`${primary} mt-5 w-full`}>
              <Link to="/forgot-password">{i18n.t('app.auth.requestNewLink')}</Link>
            </Button>
          </section>
        </div>
      </Layout>
    );
  }

  return (
    <Layout showHeader={false} hideNavigation>
      <div className={recovery || reset ? 'mx-auto max-w-md' : 'auth-welcome'}>
        {!recovery && !reset && (
          <aside className="auth-welcome__intro">
            <p className="auth-welcome__title">{i18n.t('app.auth.welcomeTitle')}</p>
            <p>{i18n.t('app.auth.welcomeDescription')}</p>
            <ul className="auth-welcome__chips">
              {(['organize', 'follow', 'share'] as const).map((item) => (
                <li key={item}>
                  <Check size={17} aria-hidden />
                  {i18n.t(`app.auth.welcomeChips.${item}`)}
                </li>
              ))}
            </ul>
            <div className="auth-welcome__art" aria-hidden="true">
              <div className="auth-welcome__card auth-welcome__card--back">
                <Dices />
              </div>
              <div className="auth-welcome__card auth-welcome__card--front">
                <Trophy />
                <span />
                <span />
              </div>
              <div className="auth-welcome__badge">
                <Crown />
              </div>
            </div>
          </aside>
        )}
        <div
          className={
            !recovery && !reset
              ? `auth-welcome__column${register ? ' auth-welcome__column--register' : ''}`
              : undefined
          }
        >
          {!recovery && !reset && (
            <Link to="/" className="auth-welcome__back">
              <ArrowLeft size={18} aria-hidden />
              {i18n.t('landing.about.back')}
            </Link>
          )}
          <div className={!recovery && !reset ? 'auth-welcome__content' : 'contents'}>
            <div
              key={screen}
              className={`${panel}${!recovery && !reset ? ' auth-welcome__form' : ''}${register ? ' auth-welcome__form--register' : ''}`}
            >
              <h1 className="text-2xl font-black">{title}</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {reset
                  ? i18n.t('app.auth.resetPasswordDescription')
                  : configured
                    ? recovery
                      ? ''
                      : i18n.t(
                          register ? 'app.auth.registerDescription' : 'app.auth.loginDescription',
                        )
                    : i18n.t('app.auth.localMode')}
              </p>
              {(notice || errors.form) && (
                <div className="mt-4" role="alert">
                  <Notice error={!notice}>{notice || i18n.t(errors.form!)}</Notice>
                </div>
              )}
              {!recovery && !reset && (
                <GoogleAuthButton
                  requiresConsent={register}
                  consentAccepted={legalAccepted}
                  captchaToken={captchaToken}
                  onCaptchaRequired={
                    turnstileSiteKey
                      ? () => showErrors({ ...errors, form: 'app.auth.errors.captchaRequired' })
                      : undefined
                  }
                  onCaptchaUsed={() => {
                    setCaptchaToken('');
                    captchaRef.current?.reset();
                  }}
                  redirectPath={returnPath}
                  onConsentRequired={() =>
                    showErrors({ ...errors, legalConsent: 'app.auth.legalConsentRequired' })
                  }
                />
              )}
              <form
                ref={formRef}
                className={register ? 'auth-welcome__register-fields' : 'mt-5 space-y-4'}
                noValidate
                onSubmit={submit}
                onBlur={(event) => recheck(event.target, true)}
                onInput={(event) => recheck(event.target)}
              >
                {register && (
                  <div className="auth-welcome__names">
                    {labelled(
                      'name',
                      i18n.t('app.common.name'),
                      <input
                        id="name"
                        name="name"
                        autoComplete="name"
                        maxLength={NAME_MAX_LENGTH}
                        className={`${field} auth-input`}
                        placeholder={i18n.t('app.auth.yourName')}
                        {...invalid('name')}
                      />,
                    )}
                    {labelled(
                      'nickname',
                      i18n.t('app.common.nickname'),
                      <input
                        id="nickname"
                        name="nickname"
                        autoComplete="off"
                        maxLength={NICKNAME_MAX_LENGTH}
                        className={`${field} auth-input`}
                        {...invalid('nickname')}
                        aria-describedby={
                          errors.nickname ? 'nickname-error nickname-help' : 'nickname-help'
                        }
                      />,
                    )}
                    <span id="nickname-help" className="block text-xs text-muted-foreground">
                      {i18n.t('app.auth.nicknameHelp')}
                    </span>
                  </div>
                )}
                {!reset &&
                  labelled(
                    'email',
                    i18n.t('app.common.email'),
                    <input
                      id="email"
                      name="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      className={`${field} auth-input`}
                      placeholder={i18n.t('app.auth.emailPlaceholder')}
                      {...invalid('email')}
                    />,
                  )}
                {!recovery && (
                  <>
                    {passwordField(
                      'password',
                      reset ? i18n.t('app.auth.newPassword') : i18n.t('app.common.password'),
                    )}
                    {screen === 'login' && (
                      <Link to="/forgot-password" className="auth-forgot">
                        {i18n.t('app.auth.forgotPassword')}
                      </Link>
                    )}
                    {(register || reset) &&
                      passwordField('confirmPassword', i18n.t('app.auth.confirmPassword'))}
                  </>
                )}
                {register && consent}
                {turnstileSiteKey && (
                  <TurnstileCaptcha
                    ref={captchaRef}
                    siteKey={turnstileSiteKey}
                    onSuccess={(token) => {
                      setCaptchaToken(token);
                      setErrors((current) => ({ ...current, form: undefined }));
                    }}
                    onExpired={() => setCaptchaToken('')}
                    onError={() => {
                      setCaptchaToken('');
                      setErrors((current) => ({
                        ...current,
                        form: 'app.auth.errors.captchaFailed',
                      }));
                    }}
                  />
                )}
                <Button disabled={busy} className={`${primary} auth-submit w-full`}>
                  {busy && <LoaderCircle className="auth-welcome__spinner" size={18} aria-hidden />}
                  {busy
                    ? i18n.t('app.auth.processing')
                    : recovery
                      ? i18n.t('app.auth.sendInstructions')
                      : reset
                        ? i18n.t('app.auth.updatePassword')
                        : i18n.t(register ? 'app.auth.createAccount' : 'app.auth.signIn')}
                </Button>
              </form>
              {(recovery || reset) && (
                <div className="mt-5 text-center">
                  <Link
                    className="text-sm text-accent underline"
                    to={`/login?next=${encodeURIComponent(returnPath)}`}
                  >
                    {i18n.t('app.auth.backToLogin')}
                  </Link>
                </div>
              )}
            </div>
            {!recovery && !reset && (
              <div className="auth-welcome__switch">
                {screen === 'login' && <>{i18n.t('app.auth.noAccount')} </>}
                <Link
                  to={`${screen === 'login' ? '/register' : '/login'}?next=${encodeURIComponent(returnPath)}`}
                >
                  {screen === 'login' ? i18n.t('app.auth.signUp') : i18n.t('app.auth.backToLogin')}
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
export function ConfirmedAccount() {
  const { user, loading } = useAuth();
  return (
    <Layout>
      <div className="mx-auto max-w-md text-center">
        <section className={panel}>
          <span className="text-4xl">✓</span>
          <h1 className="mt-3 text-2xl font-black">
            {loading
              ? i18n.t('app.auth.confirming')
              : user
                ? i18n.t('app.auth.confirmed')
                : i18n.t('app.auth.reviewConfirmation')}
          </h1>
          <p className="mt-3 text-muted-foreground">
            {user
              ? i18n.t('app.auth.confirmedDescription')
              : i18n.t('app.auth.confirmationDescription')}
          </p>
          {user && (
            <Button type="button" className={`${primary} mt-5`} onClick={() => window.close()}>
              {i18n.t('app.auth.closeTab')}
            </Button>
          )}
        </section>
      </div>
    </Layout>
  );
}
