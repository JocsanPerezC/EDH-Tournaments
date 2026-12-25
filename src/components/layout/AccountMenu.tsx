import { useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ChevronDown,
  ChevronsUpDown,
  CircleUserRound,
  Layers,
  LogOut,
  MapPinned,
  Settings,
} from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { getUserProfile } from '@/lib/account/userProfile';
import { useAuth } from '@/state/AuthContext';

/** Cuenta y su menú: al pie del sidebar en computadora, en la cabecera en celular. */
export function AccountMenu({
  placement,
  collapsed = false,
}: {
  placement: 'sidebar' | 'topbar';
  /** Sidebar contraído: solo la foto. */
  collapsed?: boolean;
}) {
  const { t } = useTranslation();
  const { isAdmin, isPlayer, role, signOut, user } = useAuth();
  const navigate = useNavigate();
  const profile = getUserProfile(user);
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const roleName = t(`app.profile.roles.${role ?? 'organizer'}`);
  const Arrow = placement === 'sidebar' ? ChevronsUpDown : ChevronDown;

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: MouseEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeWithEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener('mousedown', closeOutside);
    document.addEventListener('keydown', closeWithEscape);
    return () => {
      document.removeEventListener('mousedown', closeOutside);
      document.removeEventListener('keydown', closeWithEscape);
    };
  }, [open]);

  const links = [
    { to: '/perfil', label: t('app.shell.profile'), icon: CircleUserRound, show: true },
    { to: '/mazos', label: t('app.shell.decks'), icon: Layers, show: isPlayer },
    { to: '/sedes', label: t('app.venues.title'), icon: MapPinned, show: !isPlayer && !isAdmin },
    { to: '/configuracion', label: t('app.shell.settings'), icon: Settings, show: true },
  ].filter((link) => link.show);

  return (
    <div
      className={`app-account is-${placement}`}
      ref={container}
      onBlur={(event) => {
        // Al salir con el teclado. Un clic en una zona sin foco no trae destino.
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
          setOpen(false);
      }}
    >
      <button
        type="button"
        ref={trigger}
        className={`app-account__trigger${open ? ' is-open' : ''}`}
        aria-controls={open ? id : undefined}
        aria-expanded={open}
        aria-label={collapsed ? `${profile.nickname}, ${roleName}` : undefined}
        title={collapsed ? profile.nickname : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <Avatar name={profile.nickname} src={profile.avatarUrl} className="app-account__avatar" />
        {!collapsed && (
          <>
            <span className="app-account__text">
              <strong>{profile.nickname}</strong>
              <small>{roleName}</small>
            </span>
            <Arrow aria-hidden="true" />
          </>
        )}
      </button>
      {open && (
        <div id={id} className="app-account__menu" role="group" aria-label={t('app.shell.account')}>
          <p>{t('app.shell.account')}</p>
          {links.map(({ to, label, icon: Icon }) => (
            <Link to={to} key={to} onClick={() => setOpen(false)}>
              <Icon aria-hidden="true" />
              {label}
            </Link>
          ))}
          <div aria-hidden="true" />
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              navigate('/', { replace: true });
              void signOut().catch(() => undefined);
            }}
          >
            <LogOut aria-hidden="true" />
            {t('app.shell.signOut')}
          </button>
        </div>
      )}
    </div>
  );
}
