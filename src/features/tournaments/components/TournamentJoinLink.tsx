import { useEffect, useRef, useState } from 'react';
import { Copy, QrCode, RefreshCw, Ticket, Trash2, UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import * as QRCode from 'qrcode';
import {
  createTournamentJoinLink,
  loadTournamentJoinCode,
  loadTournamentJoinLink,
  revokeTournamentJoinLink,
} from '@/data/playerRepository';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { Button } from '@/components/ui/button';
import { copyText } from '@/components/ui/clipboard';
import { CopyField } from '@/components/ui/CopyField';
import { Modal } from '@/components/ui/modal';
import { errorMessage } from '@/lib/errorMessage';
import { publicAppUrl } from '@/lib/publicUrl';

const invitationUrl = (token: string) => publicAppUrl(`/unirse/${token}`);

/** `preview` solo se usa en el muestrario: muestra un enlace de ejemplo sin consultar Supabase. */
export function TournamentJoinLink({
  tournamentId,
  preview,
  id,
  className = 'mt-6',
}: {
  tournamentId: string;
  preview?: { token: string; code: string };
  /** Para que un botón lo despliegue (`aria-controls`). */
  id?: string;
  className?: string;
}) {
  const { t } = useTranslation();
  const [token, setToken] = useState<string | undefined>(preview?.token);
  const [code, setCode] = useState<string | undefined>(preview?.code);
  const [message, setMessage] = useState<string>();
  const [loading, setLoading] = useState(!preview);
  const [busy, setBusy] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [invitationOpen, setInvitationOpen] = useState(false);
  // El QR se guarda junto al token del que salió: si el token cambia, el anterior ya no se muestra.
  const [qr, setQr] = useState<{ token: string; dataUrl?: string; failed?: boolean }>();
  const currentQr = invitationOpen && token && qr?.token === token ? qr : undefined;
  const qrDataUrl = currentQr?.dataUrl;
  const qrError = currentQr?.failed ?? false;
  const [inviteFeedback, setInviteFeedback] = useState<'created' | 'revoked'>();
  const inviteFeedbackTimer = useRef<number | undefined>(undefined);

  useEffect(
    () => () => {
      if (inviteFeedbackTimer.current) window.clearTimeout(inviteFeedbackTimer.current);
    },
    [],
  );

  const showInviteFeedback = (feedback: 'created' | 'revoked') => {
    setInviteFeedback(feedback);
    if (inviteFeedbackTimer.current) window.clearTimeout(inviteFeedbackTimer.current);
    inviteFeedbackTimer.current = window.setTimeout(() => setInviteFeedback(undefined), 320);
  };

  useEffect(() => {
    if (preview) return;
    let active = true;
    void Promise.all([loadTournamentJoinLink(tournamentId), loadTournamentJoinCode(tournamentId)])
      .then(([nextToken, nextCode]) => {
        if (!active) return;
        setToken(nextToken);
        setCode(nextCode);
      })
      .catch((error) => {
        if (active) setMessage(errorMessage(error, t('app.joinLink.loadFailed')));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [preview, t, tournamentId]);

  useEffect(() => {
    if (!invitationOpen || !token) return;

    let active = true;
    const url = invitationUrl(token);
    void QRCode.toDataURL(url, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 560,
      color: { dark: '#111111', light: '#fffdf7' },
    })
      .then((nextQrDataUrl) => {
        if (active) setQr({ token, dataUrl: nextQrDataUrl });
      })
      .catch(() => {
        if (active) setQr({ token, failed: true });
      });

    return () => {
      active = false;
    };
  }, [invitationOpen, token]);

  const create = async () => {
    if (preview) return;
    setBusy(true);
    setMessage(undefined);
    try {
      const nextToken = await createTournamentJoinLink(tournamentId);
      const nextCode = await loadTournamentJoinCode(tournamentId);
      setToken(nextToken);
      setCode(nextCode);
      setInvitationOpen(Boolean(nextCode));
      setMessage(t('app.joinLink.created'));
      showInviteFeedback('created');
    } catch (error) {
      setMessage(errorMessage(error, t('app.joinLink.createFailed')));
    } finally {
      setBusy(false);
    }
  };

  const copy = async (value: string, successMessage: string) =>
    setMessage((await copyText(value)) ? successMessage : t('app.joinLink.copyFailed'));

  const revoke = async () => {
    setRevokeOpen(false);
    if (preview) return;
    setBusy(true);
    setMessage(undefined);
    try {
      await revokeTournamentJoinLink(tournamentId);
      setToken(undefined);
      setCode(undefined);
      setInvitationOpen(false);
      setMessage(t('app.joinLink.revoked'));
      showInviteFeedback('revoked');
    } catch (error) {
      setMessage(errorMessage(error, t('app.joinLink.revokeFailed')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      id={id}
      className={`app-panel ${className} ${inviteFeedback ? `join-link--${inviteFeedback}` : ''}`}
      aria-labelledby="join-link-title"
    >
      <div>
        <h2 id="join-link-title" className="m-0 flex items-center gap-2 text-xl">
          <UserPlus className="shrink-0 text-accent" aria-hidden="true" />
          {t('app.joinLink.title')}
        </h2>
        <p className="mb-0 mt-2 text-sm leading-6 text-muted-foreground">
          {t('app.joinLink.description')}
        </p>
      </div>

      {loading ? (
        <div className="app-loading-note mt-5">
          <i />
          <span>{t('app.common.loading')}</span>
        </div>
      ) : token ? (
        <div className={inviteFeedback === 'created' ? 'join-link-code--created' : undefined}>
          <div className="public-link">
            <CopyField
              className="is-code"
              value={code ?? ''}
              label={t('app.joinLink.code')}
              copyLabel={t('app.joinLink.copyCode')}
              onCopy={() => {
                if (code) void copy(code, t('app.joinLink.codeCopied'));
              }}
            />
            <Button
              type="button"
              variant="outline"
              className="app-button app-button--secondary app-button--icon"
              aria-label={t('app.joinLink.showCode')}
              title={t('app.joinLink.showCode')}
              onClick={() => setInvitationOpen(true)}
            >
              <QrCode size={18} aria-hidden="true" />
            </Button>
            <ActionMenu
              label={t('app.common.optionsFor', { name: t('app.joinLink.code') })}
              actions={[
                {
                  label: t('app.joinLink.rotate'),
                  icon: RefreshCw,
                  disabled: busy,
                  onSelect: () => void create(),
                },
                {
                  label: t('app.joinLink.revoke'),
                  icon: Trash2,
                  danger: true,
                  disabled: busy,
                  onSelect: () => setRevokeOpen(true),
                },
              ]}
            />
          </div>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="app-button app-button--secondary mt-5"
          disabled={busy}
          onClick={() => void create()}
        >
          <Ticket size={16} aria-hidden="true" />
          {t('app.joinLink.create')}
        </Button>
      )}
      {message && (
        <p role="status" className="mb-0 mt-4 text-sm font-semibold text-muted-foreground">
          {message}
        </p>
      )}
      {revokeOpen && (
        <Modal
          title={t('app.joinLink.revoke')}
          description={t('app.joinLink.revokeConfirm')}
          onClose={() => setRevokeOpen(false)}
        >
          <div className="flex flex-wrap justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              className="app-button app-button--secondary"
              disabled={busy}
              onClick={() => setRevokeOpen(false)}
            >
              {t('app.common.cancel')}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="app-button app-button--danger"
              disabled={busy}
              onClick={() => void revoke()}
            >
              <Trash2 size={16} aria-hidden="true" />
              {t('app.joinLink.revoke')}
            </Button>
          </div>
        </Modal>
      )}
      {invitationOpen && token && code && (
        <Modal
          title={t('app.joinLink.code')}
          description={t('app.joinLink.displayDescription')}
          dialogClassName="invite-code-display"
          onClose={() => setInvitationOpen(false)}
        >
          <div
            className={`invite-code-display__content ${inviteFeedback === 'created' ? 'invite-code-display__content--created' : ''}`}
          >
            <div className="invite-code-display__code">
              <strong>{code}</strong>
            </div>
            <div className="invite-code-display__qr">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt={t('app.joinLink.qrAlt')} />
              ) : qrError ? (
                <p role="alert">{t('app.joinLink.qrFailed')}</p>
              ) : (
                <div className="app-loading-note">
                  <i />
                  <span>{t('app.common.loading')}</span>
                </div>
              )}
              {!qrError && <p>{t('app.joinLink.scanQr')}</p>}
            </div>
          </div>
          <div className="invite-code-display__actions">
            <Button
              type="button"
              className="app-button app-button--primary"
              onClick={() => void copy(code, t('app.joinLink.codeCopied'))}
            >
              <Copy size={16} aria-hidden="true" />
              {t('app.joinLink.copyCode')}
            </Button>
          </div>
        </Modal>
      )}
    </section>
  );
}
