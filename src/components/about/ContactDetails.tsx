import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { copyWithToast } from '@/components/ui/clipboard';

/** Mismo correo de contacto que publica la Política de privacidad. */
const CONTACT_EMAIL = 'edhtournamentscr@gmail.com';
const GITHUB_URL = 'https://github.com/JocsanPerezC';

/** Cómo escribirnos. Lo usan la página pública «Contacto» y la de Ajustes. */
export function ContactDetails() {
  const { t } = useTranslation();
  // Copiar es más útil que mailto: muchos no tienen un programa de correo configurado.
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);
  const copyEmail = async () => {
    const copiedEmail = await copyWithToast(
      CONTACT_EMAIL,
      t('landing.about.emailCopied'),
      t('landing.about.emailCopyFailed', { email: CONTACT_EMAIL }),
    );
    if (!copiedEmail) return;
    setCopied(true);
    window.clearTimeout(copiedTimer.current);
    copiedTimer.current = window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="about-page__contact">
      <p>{t('landing.about.adoptText')}</p>
      <p>{t('landing.about.contactText')}</p>
      <div className="about-page__actions">
        <button
          type="button"
          className="app-button app-button--primary"
          aria-label={t('landing.about.copyEmail', { email: CONTACT_EMAIL })}
          onClick={() => void copyEmail()}
        >
          {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
          {CONTACT_EMAIL}
        </button>
        <a
          className="app-button app-button--secondary"
          href={GITHUB_URL}
          target="_blank"
          rel="noreferrer"
        >
          {t('landing.about.github')}
          <ExternalLink size={14} aria-hidden />
        </a>
      </div>
      <p className="about-page__maker">{t('landing.about.maker')}</p>
    </div>
  );
}
