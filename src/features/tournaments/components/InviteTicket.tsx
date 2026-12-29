import { useEffect, useState, type ReactNode } from 'react';
import { Copy, KeyRound, Maximize, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import * as QRCode from 'qrcode';
import type { TournamentInvitation } from '@/data/playerRepository';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { Button } from '@/components/ui/button';
import { copyWithToast } from '@/components/ui/clipboard';
import { ShareButton } from '@/components/ui/ShareButton';
import { publicAppUrl } from '@/lib/publicUrl';

const invitationUrl = (token: string) => publicAppUrl(`/unirse/${token}`);

/** La entrada que se comparte: el código enorme y, tras el corte, el QR. */
export function InviteTicket({
  name,
  invitation: { token, code },
  actions,
}: {
  name?: string;
  invitation: TournamentInvitation;
  actions?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <section className="join-ticket invite-ticket">
      <div className="invite-ticket__main">
        {name && <h3>{name}</h3>}
        {code && (
          <p className="invite-ticket__code">
            <span>{t('app.joinLink.code')}</span>
            <strong>{code}</strong>
          </p>
        )}
        {actions}
      </div>
      <div className="join-ticket__stub invite-ticket__stub">
        <InviteQr url={invitationUrl(token)} />
      </div>
    </section>
  );
}

/** Lo que se hace con la entrada: compartirla es lo principal; cambiar el código va en «···». */
export function InviteActions({
  name,
  invitation: { token, code },
  busy = false,
  onEnlarge,
  onRotate,
  onRevoke,
}: {
  name: string;
  invitation: TournamentInvitation;
  busy?: boolean;
  onEnlarge: () => void;
  onRotate: () => void;
  onRevoke: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="invite-ticket__actions">
      <ShareButton
        url={invitationUrl(token)}
        title={name}
        label={t('app.common.share')}
        className="app-button app-button--primary"
      />
      {code && (
        <Button
          type="button"
          variant="outline"
          className="app-button app-button--secondary"
          onClick={() =>
            void copyWithToast(code, t('app.joinLink.codeCopied'), t('app.joinLink.copyFailed'))
          }
        >
          <Copy size={16} aria-hidden="true" />
          {t('app.joinLink.copyCode')}
        </Button>
      )}
      <Button
        type="button"
        variant="outline"
        className="app-button app-button--secondary app-button--icon"
        aria-label={t('app.joinLink.enlarge')}
        title={t('app.joinLink.enlarge')}
        onClick={onEnlarge}
      >
        <Maximize size={18} aria-hidden="true" />
      </Button>
      <ActionMenu
        label={t('app.common.optionsFor', { name: t('app.joinLink.code') })}
        actions={[
          { label: t('app.joinLink.rotate'), icon: KeyRound, disabled: busy, onSelect: onRotate },
          {
            label: t('app.joinLink.revoke'),
            icon: Trash2,
            danger: true,
            disabled: busy,
            onSelect: onRevoke,
          },
        ]}
      />
    </div>
  );
}

function InviteQr({ url }: { url: string }) {
  const { t } = useTranslation();
  const [image, setImage] = useState<string>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(url, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 1120,
      color: { dark: '#111111', light: '#fffdf7' },
    })
      .then((next) => active && setImage(next))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [url]);
  if (failed) return <p role="alert">{t('app.joinLink.qrFailed')}</p>;
  return (
    <>
      <span className="invite-ticket__qr">
        {image && <img src={image} alt={t('app.joinLink.qrAlt')} />}
      </span>
      <p>{t('app.joinLink.scanQr')}</p>
    </>
  );
}
