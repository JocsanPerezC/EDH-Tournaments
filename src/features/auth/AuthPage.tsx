import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAuth } from '@/state/AuthContext';
import {
  invitationReturnPath,
  savedInvitationReturnPath,
} from '@/lib/account/invitationReturnPath';
import { ArrowLeft, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GoogleAuthButton } from '@/features/auth/components/GoogleAuthButton';
import {
  TurnstileCaptcha,
  type TurnstileCaptchaHandle,
} from '@/features/auth/components/TurnstileCaptcha';
import { Notice } from '@/components/feedback/Notice';
import i18n from '@/i18n';
import { currentLegalConsent } from '@/lib/account/legal';
import { normalizeNickname } from '@/lib/account/userProfile';
import {
  authErrorFromServer,
  consentErrors,
  validateAuth,
  type AuthErrors,
  type AuthField,
} from '@/lib/account/authValidation';
import { useRecoveryLink } from '@/features/auth/useRecoveryLink';
import { RegisterNameFields } from '@/features/auth/components/RegisterNameFields';
import { FIELD_ORDER, invalidField, readValues } from '@/features/auth/authFields';
import {
  InvalidResetLink,
  PasswordUpdated,
  RecoveryOpened,
} from '@/features/auth/components/AuthMessages';
import { AuthWelcome } from '@/features/auth/components/AuthWelcome';
import { LabelledField } from '@/features/auth/components/LabelledField';
import { LegalConsentField } from '@/features/auth/components/LegalConsentField';
import { PasswordField } from '@/features/auth/components/PasswordField';
import { Layout } from '@/components/layout/Layout';
import { field, panel, primary } from '@/components/ui/classes';
import '@/styles/auth.css';

const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim();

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
  const [showPassword, setShowPassword] = useState(false);
  const [legalConsent, setLegalConsent] = useState(false);
  const [ageConsent, setAgeConsent] = useState(false);
  const [captchaToken, setCaptchaToken] = useState('');
  const recovery = screen === 'recovery';
  const reset = screen === 'reset';
  const register = screen === 'register';
  const { recoveryOpened, markRequested } = useRecoveryLink({
    recovery,
    reset,
    signedIn: Boolean(user),
  });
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

  // La misma pantalla sirve para entrar, registrarse y recuperar: al cambiar, empieza limpia.
  const [currentScreen, setCurrentScreen] = useState(screen);
  if (currentScreen !== screen) {
    setCurrentScreen(screen);
    setErrors({});
    setSubmitted(false);
    setNotice('');
    setCaptchaToken('');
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
        markRequested();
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

  if (passwordUpdated) return <PasswordUpdated />;
  if (recoveryOpened) return <RecoveryOpened />;
  if (reset && configured && !loading && !user) return <InvalidResetLink />;

  return (
    <Layout showHeader={false} hideNavigation>
      <div className={recovery || reset ? 'mx-auto max-w-md' : 'auth-welcome'}>
        {!recovery && !reset && <AuthWelcome />}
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
                  consentAccepted={legalConsent && ageConsent}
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
                    showErrors({ ...errors, ...consentErrors({ legalConsent, ageConsent }) })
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
                {register && <RegisterNameFields errors={errors} />}
                {!reset && (
                  <LabelledField
                    name="email"
                    label={i18n.t('app.common.email')}
                    error={errors.email}
                  >
                    <input
                      id="email"
                      name="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      className={`${field} auth-input`}
                      placeholder={i18n.t('app.auth.emailPlaceholder')}
                      {...invalidField('email', errors.email)}
                    />
                  </LabelledField>
                )}
                {!recovery && (
                  <>
                    <PasswordField
                      name="password"
                      label={reset ? i18n.t('app.auth.newPassword') : i18n.t('app.common.password')}
                      error={errors.password}
                      isNew={register || reset}
                      showRequirement={register}
                      visible={showPassword}
                      onToggle={() => setShowPassword((value) => !value)}
                    />
                    {screen === 'login' && (
                      <Link to="/forgot-password" className="auth-forgot">
                        {i18n.t('app.auth.forgotPassword')}
                      </Link>
                    )}
                    {(register || reset) && (
                      <PasswordField
                        name="confirmPassword"
                        label={i18n.t('app.auth.confirmPassword')}
                        error={errors.confirmPassword}
                        isNew
                        visible={showPassword}
                        onToggle={() => setShowPassword((value) => !value)}
                      />
                    )}
                  </>
                )}
                {register && (
                  <LegalConsentField
                    legal={{
                      checked: legalConsent,
                      error: errors.legalConsent,
                      onChange: (checked) => {
                        setLegalConsent(checked);
                        if (checked)
                          setErrors((current) => ({ ...current, legalConsent: undefined }));
                      },
                    }}
                    age={{
                      checked: ageConsent,
                      error: errors.ageConsent,
                      onChange: (checked) => {
                        setAgeConsent(checked);
                        if (checked)
                          setErrors((current) => ({ ...current, ageConsent: undefined }));
                      },
                    }}
                  />
                )}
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
