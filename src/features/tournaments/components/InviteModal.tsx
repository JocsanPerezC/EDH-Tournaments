import { useEffect, useState } from 'react';
import { RefreshCw, Ticket } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  createTournamentInvitation,
  openTournamentInvitation,
  revokeTournamentJoinLink,
  type TournamentInvitation,
} from '@/data/playerRepository';
import type { Tournament } from '@/domain/types';
import { ConfirmModal } from '@/components/feedback/ConfirmModal';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { showToast } from '@/components/ui/toast';
import { InviteActions, InviteTicket } from '@/features/tournaments/components/InviteTicket';
import { errorMessage } from '@/lib/errorMessage';
import { useFullscreen, useWakeLock } from '@/lib/screen';

/** Mientras se muestra en grande, la pantalla no se apaga. */
function KeepAwake() {
  useWakeLock();
  return null;
}

/**
 * «Invitar jugadores»: la entrada del torneo sobre el paño. Si aún no hay código, se crea al abrir;
 * con el torneo finalizado ya nadie se inscribe, así que ahí solo se crea si se pide.
 */
export function InviteModal({
  tournament,
  onClose,
}: {
  tournament: Pick<Tournament, 'id' | 'name' | 'status'>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [invitation, setInvitation] = useState<TournamentInvitation>();
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [revoking, setRevoking] = useState(false);
  // En grande: solo el código y el QR, para mostrarlos en la tienda desde un televisor o el celular.
  const [big, setBig] = useState(false);
  const fullscreen = useFullscreen();
  const createIfMissing = tournament.status !== 'finalizado';

  useEffect(() => {
    let active = true;
    openTournamentInvitation(tournament.id, createIfMissing)
      .then((next) => {
        if (!active) return;
        setInvitation(next);
        setStatus('ready');
      })
      .catch(() => {
        if (active) setStatus('failed');
      });
    return () => {
      active = false;
    };
  }, [attempt, createIfMissing, tournament.id]);

  useEffect(() => {
    // Escape saca al navegador de la pantalla completa sin avisar a la ventana.
    const update = () => {
      if (!document.fullscreenElement) setBig(false);
    };
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);
  const enlarge = (next: boolean) => {
    setBig(next);
    // Donde el navegador no la permite (iPhone), la ventana igual ocupa toda la página.
    if (fullscreen.supported && fullscreen.active !== next) void fullscreen.toggle();
  };

  /** Hace un cambio en la invitación y avisa cómo salió. */
  const change = async (
    action: () => Promise<TournamentInvitation | undefined>,
    done: string,
    failed: string,
  ) => {
    setBusy(true);
    try {
      setInvitation(await action());
      showToast(done);
    } catch (error) {
      showToast(errorMessage(error, failed), true);
    } finally {
      setBusy(false);
    }
  };
  const create = () =>
    void change(
      () => createTournamentInvitation(tournament.id),
      t('app.joinLink.created'),
      t('app.joinLink.createFailed'),
    );
  const revoke = () => {
    setRevoking(false);
    void change(
      async () => void (await revokeTournamentJoinLink(tournament.id)),
      t('app.joinLink.revoked'),
      t('app.joinLink.revokeFailed'),
    );
  };

  // Ocupa el lugar de la entrada, para no apilar dos ventanas.
  if (revoking)
    return (
      <ConfirmModal
        title={t('app.joinLink.revoke')}
        description={t('app.joinLink.revokeConfirm')}
        confirmLabel={t('app.joinLink.revoke')}
        destructive
        onClose={() => setRevoking(false)}
        onConfirm={revoke}
      />
    );

  if (big && invitation)
    return (
      <Modal
        key="big"
        title={tournament.name}
        dialogClassName="invite-modal is-big"
        onClose={() => enlarge(false)}
      >
        <KeepAwake />
        <InviteTicket invitation={invitation} />
      </Modal>
    );

  return (
    <Modal
      key="ticket"
      title={t('app.joinLink.title')}
      dialogClassName="invite-modal"
      onClose={onClose}
    >
      {status === 'loading' ? (
        <div className="invite-modal__note" role="status">
          <div className="app-loading-note">
            <i />
            <span>{t('app.common.loading')}</span>
          </div>
        </div>
      ) : status === 'failed' ? (
        <div className="invite-modal__note" role="alert">
          <p>{t('app.joinLink.loadFailed')}</p>
          <Button
            type="button"
            variant="outline"
            className="app-button app-button--secondary"
            onClick={() => {
              setStatus('loading');
              setAttempt((current) => current + 1);
            }}
          >
            <RefreshCw size={16} aria-hidden="true" />
            {t('app.joinLink.retry')}
          </Button>
        </div>
      ) : invitation ? (
        <InviteTicket
          // Con otro código entra una entrada nueva.
          key={invitation.token}
          name={tournament.name}
          invitation={invitation}
          actions={
            <InviteActions
              name={tournament.name}
              invitation={invitation}
              busy={busy}
              onEnlarge={() => enlarge(true)}
              onRotate={create}
              onRevoke={() => setRevoking(true)}
            />
          }
        />
      ) : (
        <div className="invite-modal__note">
          <p>{t('app.joinLink.none')}</p>
          <Button
            type="button"
            variant="outline"
            className="app-button app-button--primary"
            disabled={busy}
            onClick={create}
          >
            <Ticket size={16} aria-hidden="true" />
            {t('app.joinLink.create')}
          </Button>
        </div>
      )}
    </Modal>
  );
}
