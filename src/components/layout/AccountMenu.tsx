import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ChevronsUpDown,
  CircleHelp,
  CircleUserRound,
  LogOut,
  MapPinned,
  Settings,
  UsersRound,
} from 'lucide-react';
import { TournamentGuide } from '@/components/tournament/TournamentGuide';
import { Avatar } from '@/components/ui/Avatar';
import { useMenu } from '@/components/ui/useMenu';
import { getUserProfile } from '@/lib/account/userProfile';
import { useAuth } from '@/state/AuthContext';
import { usePendingRequests } from '@/state/pendingRequests';

/**
 * Cuenta y su menú: en la cabecera en computadora (al pie del sidebar en Administración) y en la
 * barra inferior en celular.
 */
export function AccountMenu({
  placement,
  collapsed = placement === 'top',
}: {
  placement: 'top' | 'sidebar' | 'bar';
  /** Solo la foto: en la cabecera y en el sidebar contraído. */
  collapsed?: boolean;
}) {
  const { t } = useTranslation();
  const { isAdmin, isPlayer, role, signOut, user } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const profile = getUserProfile(user);
  const { open, setOpen, container, trigger, id, onBlur } = useMenu();
  const [guideOpen, setGuideOpen] = useState(false);
  const roleName = t(`app.profile.roles.${role ?? 'organizer'}`);
  const inBar = placement === 'bar';
  const isOrganizer = !isPlayer && !isAdmin;
  const pending = usePendingRequests();
  // En computadora, las de quien organiza se avisan en «Mis sedes», que está en la cabecera.
  const requests = isPlayer || inBar ? pending : 0;

  const links = [
    { to: '/perfil', label: t('app.shell.profile'), icon: CircleUserRound, show: !isAdmin },
    { to: '/amigos', label: t('app.friends.title'), icon: UsersRound, show: isPlayer },
    {
      to: '/sedes',
      label: t('app.venues.title'),
      icon: MapPinned,
      // En la barra de celular no cabe; en la cabecera ya está.
      show: isOrganizer && inBar,
    },
    { to: '/configuracion', label: t('app.shell.settings'), icon: Settings, show: true },
  ].filter((link) => link.show);
  const inSection = links.some((link) => pathname.startsWith(link.to));

  return (
    <div className={`app-account is-${placement}`} ref={container} onBlur={onBlur}>
      <button
        type="button"
        ref={trigger}
        className={
          inBar
            ? `app-sidebar__link is-compact${open || inSection ? ' is-active' : ''}`
            : `app-account__trigger${open || (placement === 'top' && inSection) ? ' is-open' : ''}`
        }
        aria-controls={open ? id : undefined}
        aria-expanded={open}
        aria-label={
          inBar
            ? `${t('app.shell.account')}: ${profile.nickname}`
            : collapsed
              ? `${profile.nickname}, ${roleName}`
              : undefined
        }
        aria-describedby={requests > 0 ? `${id}-requests` : undefined}
        title={collapsed ? profile.nickname : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="app-account__photo">
          <Avatar name={profile.nickname} src={profile.avatarUrl} className="app-account__avatar" />
          {requests > 0 && <i aria-hidden="true" />}
        </span>
        {inBar && <span>{t('app.shell.account')}</span>}
        {!collapsed && !inBar && (
          <>
            <span className="app-account__text">
              <strong>{profile.nickname}</strong>
              <small>{roleName}</small>
            </span>
            <ChevronsUpDown aria-hidden="true" />
          </>
        )}
      </button>
      {requests > 0 && (
        <span id={`${id}-requests`} hidden>
          {t(isPlayer ? 'app.friends.pending' : 'app.venues.sharing.pending')}
        </span>
      )}
      {open && (
        <div id={id} className="app-menu" role="group" aria-label={t('app.shell.account')}>
          {placement !== 'sidebar' ? (
            <p className="app-account__text">
              <strong>{profile.nickname}</strong>
              <small>{roleName}</small>
            </p>
          ) : (
            <p>{t('app.shell.account')}</p>
          )}
          {links.map(({ to, label, icon: Icon }) => (
            <Link to={to} key={to} onClick={() => setOpen(false)}>
              <Icon aria-hidden="true" />
              {label}
              {(to === '/amigos' || to === '/sedes') && requests > 0 && (
                <b className="friend-count">{requests}</b>
              )}
            </Link>
          ))}
          {isOrganizer && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                trigger.current?.focus(); // Al cerrar la guía, el foco vuelve aquí.
                setGuideOpen(true);
              }}
            >
              <CircleHelp aria-hidden="true" />
              {t('app.shell.guide')}
            </button>
          )}
          <div aria-hidden="true" />
          <button
            type="button"
            className="is-danger"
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
      {guideOpen && <TournamentGuide onClose={() => setGuideOpen(false)} />}
    </div>
  );
}
