import { Check, Crown, Dices, Trophy } from 'lucide-react';
import i18n from '@/i18n';

/** Presentación junto al formulario de entrar y crear cuenta. */
export function AuthWelcome() {
  return (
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
  );
}
