import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { type RegistrationRole, useAuth } from '@/state/AuthContext';
import { LegalConsentField } from '@/features/auth/components/LegalConsentField';
import { RoleChoice } from '@/features/auth/components/RoleChoice';
import { SetupNickname } from '@/features/auth/components/SetupNickname';
import { consentErrors, nicknameError, type FieldErrors } from '@/lib/account/authValidation';
import { getUserProfile, normalizeNickname } from '@/lib/account/userProfile';

function destinationFrom(value: string | null) {
  return value?.startsWith('/') && !value.startsWith('//') ? value : '/dashboard';
}

type Field = 'nickname' | 'role' | 'legalConsent' | 'ageConsent';
/** Orden en pantalla: el primer campo con error recibe el foco. */
const FIELD_ORDER: Field[] = ['nickname', 'role', 'legalConsent', 'ageConsent'];

/** Última pantalla de una cuenta nueva: apodo (con Google), rol y documentos. */
export function CompleteRolePage() {
  const { t } = useTranslation();
  const {
    user,
    requiresLegalConsent,
    requiresRoleSelection,
    completeRegistrationRole,
    acceptLegalConsent,
    saveNickname,
    isNicknameAvailable,
  } = useAuth();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<Field>>({});
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [role, setRole] = useState<RegistrationRole>();
  const [legalConsent, setLegalConsent] = useState(false);
  const [ageConsent, setAgeConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const destination = destinationFrom(searchParams.get('next'));
  const joinsByInvitation = destination.startsWith('/unirse/');
  const automaticPlayerRole = useRef(false);
  const choosesNickname = user?.app_metadata.provider === 'google';
  const { nickname: currentNickname, avatarUrl } = getUserProfile(user);

  useEffect(() => {
    if (
      !joinsByInvitation ||
      requiresLegalConsent ||
      !requiresRoleSelection ||
      automaticPlayerRole.current
    )
      return;
    automaticPlayerRole.current = true;
    void completeRegistrationRole('player')
      .then(() => navigate(destination, { replace: true }))
      .catch(() => {
        automaticPlayerRole.current = false;
        setError(t('app.auth.roleSaveFailed'));
      });
  }, [
    completeRegistrationRole,
    destination,
    joinsByInvitation,
    navigate,
    requiresLegalConsent,
    requiresRoleSelection,
    t,
  ]);

  if (!user) return <Navigate to="/login" replace />;
  if (!requiresRoleSelection) return <Navigate to={destination} replace />;
  if (joinsByInvitation && !requiresLegalConsent && !error)
    return (
      <div className="app-loading-note">
        <i />
        <span>{t('app.join.joining')}</span>
      </div>
    );

  /** Muestra cada error junto a su campo y lleva el foco al primero. Devuelve si hubo alguno. */
  function showFieldErrors(form: HTMLFormElement, found: typeof fieldErrors) {
    setFieldErrors(found);
    const first = FIELD_ORDER.find((name) => found[name]);
    if (first) form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    return Boolean(first);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const nickname = String(new FormData(form).get('nickname') ?? '');
    setError('');
    const found: FieldErrors<Field> = requiresLegalConsent
      ? consentErrors({ legalConsent, ageConsent })
      : {};
    if (choosesNickname) found.nickname = nicknameError(nickname);
    // Con una invitación la cuenta es de jugador; si no, el rol se elige.
    const chosenRole = joinsByInvitation ? 'player' : role;
    if (!chosenRole) found.role = 'app.auth.roleRequired';
    if (showFieldErrors(form, found) || !chosenRole) return;
    setBusy(true);
    // De aquí en adelante el rol lo guarda este envío, no el efecto de la invitación.
    automaticPlayerRole.current = true;
    try {
      // Con Google el apodo se genera solo; aquí se puede confirmar o cambiar.
      const normalized = normalizeNickname(nickname);
      if (choosesNickname && normalized && normalized !== currentNickname) {
        if (!(await isNicknameAvailable(normalized))) {
          showFieldErrors(form, { nickname: 'app.auth.nicknameTaken' });
          return;
        }
        try {
          await saveNickname(normalized);
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : t('app.auth.roleSaveFailed'));
          return;
        }
      }
      if (requiresLegalConsent) await acceptLegalConsent();
      await completeRegistrationRole(chosenRole);
      navigate(destination, { replace: true });
    } catch {
      setError(t('app.auth.roleSaveFailed'));
    } finally {
      setBusy(false);
    }
  }

  const clearError = (name: Field) =>
    setFieldErrors((current) => ({ ...current, [name]: undefined }));

  return (
    <section className="app-panel account-setup">
      <h1>{t('app.auth.setupTitle')}</h1>
      {joinsByInvitation && <p>{t('app.auth.invitationPlayerHelp')}</p>}
      <form noValidate onSubmit={submit}>
        {choosesNickname && (
          <SetupNickname
            initial={currentNickname}
            avatarUrl={avatarUrl}
            error={fieldErrors.nickname}
            onChange={(value) => {
              if (fieldErrors.nickname)
                setFieldErrors((current) => ({ ...current, nickname: nicknameError(value) }));
            }}
          />
        )}
        {!joinsByInvitation && (
          <RoleChoice
            value={role}
            error={fieldErrors.role}
            onChange={(chosen) => {
              setRole(chosen);
              clearError('role');
            }}
          />
        )}
        {requiresLegalConsent && (
          <LegalConsentField
            legal={{
              checked: legalConsent,
              error: fieldErrors.legalConsent,
              onChange: (checked) => {
                setLegalConsent(checked);
                if (checked) clearError('legalConsent');
              },
            }}
            age={{
              checked: ageConsent,
              error: fieldErrors.ageConsent,
              onChange: (checked) => {
                setAgeConsent(checked);
                if (checked) clearError('ageConsent');
              },
            }}
          />
        )}
        {error && (
          <p role="alert" className="text-sm text-danger-text">
            {error}
          </p>
        )}
        <Button disabled={busy} className="app-button app-button--primary w-full">
          {t(busy ? 'app.auth.processing' : joinsByInvitation ? 'app.join.open' : 'app.auth.start')}
        </Button>
      </form>
    </section>
  );
}
