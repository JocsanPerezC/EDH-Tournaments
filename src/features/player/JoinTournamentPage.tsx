import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { joinTournament } from '@/data/playerRepository';
import { getUserProfile } from '@/lib/account/userProfile';
import { clearInvitationReturnPath } from '@/lib/account/invitationReturnPath';
import { useAuth } from '@/state/AuthContext';
import { Button } from '@/components/ui/button';
import { QrScannerModal } from '@/components/tournament/QrScannerModal';
import { listDecks, type Deck } from '@/data/deckRepository';
import { JoinCodeForm } from '@/features/player/components/JoinCodeForm';
import { JoinScanStub } from '@/features/player/components/JoinScanStub';
import { JoinTicket } from '@/features/player/components/JoinTicket';
import { CODE_LENGTH, invitationFrom } from '@/features/player/joinCode';
import { TournamentDeckChooser } from '@/features/decks/TournamentDeckChooser';

/** Lo que se ve sentarse a la mesa antes de pasar al inicio. */
const SEATED_MS = 1100;

export function JoinTournamentPage() {
  const { t } = useTranslation();
  const { token } = useParams();
  const { configured, isPlayer, loading, user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [invalid, setInvalid] = useState<string>();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [joined, setJoined] = useState(false);
  // Tras inscribirse, si la cuenta tiene mazos, se ofrece elegir uno (opcional).
  const [deckStep, setDeckStep] = useState<{ tournamentId: string; decks: Deck[] }>();
  const [chosenDeck, setChosenDeck] = useState<Deck>();
  const attemptedToken = useRef<string | undefined>(undefined);
  const joinTimer = useRef<number | undefined>(undefined);

  useEffect(
    () => () => {
      if (joinTimer.current) window.clearTimeout(joinTimer.current);
    },
    [],
  );

  const completeJoin = useCallback(
    async (invitation: string) => {
      if (!user) return;
      setBusy(true);
      setJoined(false);
      setError(undefined);
      try {
        const tournamentId = await joinTournament(invitation, getUserProfile(user).nickname);
        clearInvitationReturnPath();
        setJoined(true);
        const decks = tournamentId ? await listDecks().catch(() => []) : [];
        if (tournamentId && decks.length) {
          setDeckStep({ tournamentId, decks });
          return;
        }
        joinTimer.current = window.setTimeout(
          () => navigate('/dashboard', { replace: true }),
          SEATED_MS,
        );
      } catch (reason) {
        clearInvitationReturnPath();
        setError(reason instanceof Error ? reason.message : t('app.join.error'));
      } finally {
        setBusy(false);
      }
    },
    [navigate, t, user],
  );

  const completeScannedJoin = useCallback(
    (value: string) => {
      const invitation = invitationFrom(value);
      if (!invitation) return;
      setScannerOpen(false);
      void completeJoin(invitation);
    },
    [completeJoin],
  );

  useEffect(() => {
    if (!token || !user || !isPlayer || loading || attemptedToken.current === token) return;
    attemptedToken.current = token;
    void completeJoin(token);
  }, [completeJoin, isPlayer, loading, token, user]);

  useEffect(() => {
    if (token && user && !loading && !isPlayer) clearInvitationReturnPath();
  }, [isPlayer, loading, token, user]);

  if (!configured) return <Navigate to="/" replace />;
  const player = user ? getUserProfile(user) : undefined;
  if (deckStep)
    return (
      <JoinTicket
        title={t('app.decks.pickTitle')}
        description={t('app.decks.pickHelp')}
        player={player}
        seated
        card={chosenDeck?.commanderImage}
      >
        <p className="join-confirmation" role="status">
          <Check size={18} aria-hidden />
          {t('app.join.success')}
        </p>
        <div className="mt-5">
          <TournamentDeckChooser
            tournamentId={deckStep.tournamentId}
            decks={deckStep.decks}
            dismissLabel={t('app.decks.notNow')}
            onSelect={setChosenDeck}
            onDone={() => navigate('/dashboard', { replace: true })}
          />
        </div>
      </JoinTicket>
    );
  if (!token) {
    const canJoin = Boolean(user && isPlayer);
    // Sin sesión, la ruta de la invitación lleva a entrar y luego termina la inscripción.
    const join = (value: string) => {
      const invitation = invitationFrom(value);
      if (canJoin) void completeJoin(invitation);
      else navigate(`/unirse/${invitation}`);
    };
    const submitCode = () => {
      if (code.length === CODE_LENGTH) return join(code);
      setError(undefined);
      setInvalid(t(code ? 'app.join.codeLength' : 'app.messages.required'));
    };
    return (
      <>
        <JoinTicket
          title={t('app.join.title')}
          description={t('app.join.manualDescription')}
          player={player}
          steps={code.length}
          seated={joined}
          stub={
            canJoin && (
              <JoinScanStub disabled={busy || joined} onScan={() => setScannerOpen(true)} />
            )
          }
        >
          <JoinCodeForm
            code={code}
            onCode={(next) => {
              setCode(next);
              setInvalid(undefined);
              setError(undefined);
            }}
            invalid={invalid}
            failure={error}
            busy={busy}
            joined={joined}
            onSubmit={submitCode}
            onLink={join}
          />
        </JoinTicket>
        {scannerOpen && (
          <QrScannerModal onClose={() => setScannerOpen(false)} onScan={completeScannedJoin} />
        )}
      </>
    );
  }
  if (!user && !loading) return <Navigate to={`/login?next=/unirse/${token}`} replace />;
  if (!loading && !isPlayer)
    return (
      <section className="mx-auto max-w-md">
        <div className="app-panel">
          <h1 className="m-0 text-3xl">{t('app.join.playerOnlyTitle')}</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            {t('app.join.playerOnlyDescription')}
          </p>
          <Button asChild className="app-button app-button--secondary mt-5">
            <Link to="/dashboard">{t('app.join.back')}</Link>
          </Button>
        </div>
      </section>
    );
  if (loading || !user)
    return (
      <div className="app-loading-note">
        <i />
        <span>{t('app.common.loading')}</span>
      </div>
    );

  return (
    <JoinTicket
      title={t('app.join.title')}
      player={player}
      steps={error ? 0 : CODE_LENGTH}
      seated={joined}
    >
      {error ? (
        <>
          <div role="alert" className="join-ticket__error mt-3">
            <p>{error}</p>
            <small>{t('app.join.validationHelp')}</small>
          </div>
          <Button asChild className="app-button app-button--secondary mt-5">
            <Link to="/unirse">{t('app.join.tryAnother')}</Link>
          </Button>
        </>
      ) : joined ? (
        <p className="join-confirmation" role="status">
          <Check size={18} aria-hidden />
          {t('app.join.success')}
        </p>
      ) : (
        <div className="app-loading-note mt-4">
          <i />
          <span>{t('app.join.joining')}</span>
        </div>
      )}
    </JoinTicket>
  );
}
