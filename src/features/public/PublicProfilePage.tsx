import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Link2 } from 'lucide-react';
import { BackLink } from '@/components/layout/BackLink';
import { loadPublicProfile, type PublicProfile } from '@/data/publicProfileRepository';
import { profileStatistics } from '@/domain/publicProfile';
import { TournamentHistory } from '@/features/player/components/PlayerHistory';
import { StatisticsLedger } from '@/features/player/components/StatisticsLedger';
import { PlayerRecordSkeleton } from '@/components/feedback/Skeleton';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/button';
import { copyLinkWithToast } from '@/components/ui/clipboard';
import { ToastViewport } from '@/components/ui/ToastViewport';
import { publicAppUrl } from '@/lib/publicUrl';
import { useAuth } from '@/state/AuthContext';

/**
 * Perfil público de un jugador (/u/:apodo): sus estadísticas de torneos públicos y sus
 * comandantes. Solo existe si el jugador lo hizo público desde su perfil.
 */
export function PublicProfilePage() {
  const { nickname = '' } = useParams();
  const { t } = useTranslation();
  const { user } = useAuth();
  const [profile, setProfile] = useState<PublicProfile>();
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>('loading');

  useEffect(() => {
    let active = true;
    void loadPublicProfile(nickname)
      .then((data) => {
        if (!active) return;
        setProfile(data);
        setStatus(data ? 'ready' : 'missing');
      })
      .catch(() => {
        if (active) setStatus('missing');
      });
    return () => {
      active = false;
    };
  }, [nickname]);

  // Como la vista pública de un torneo: página propia, sin encabezado ni barra de la app.
  if (status === 'missing' || (status === 'ready' && !profile))
    return (
      <main className="public-scoreboard public-scoreboard--status">
        <div className="app-empty-state">
          <span aria-hidden>?</span>
          <p>{t('app.publicProfile.missing')}</p>
          <Link to={user ? '/dashboard' : '/'} className="app-button app-button--secondary">
            {t(user ? 'app.public.back' : 'app.public.goHome')}
          </Link>
        </div>
      </main>
    );
  return (
    <main className="public-scoreboard">
      <div className="public-scoreboard__wrap">
        {profile ? (
          <PublicProfileView profile={profile} />
        ) : (
          <PlayerRecordSkeleton label={t('app.common.loading')} />
        )}
      </div>
      <ToastViewport />
    </main>
  );
}

/** El perfil ya cargado; exportado también para el muestrario. */
export function PublicProfileView({ profile }: { profile: PublicProfile }) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const since = new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric' }).format(
    new Date(profile.memberSince),
  );
  const copyLink = () =>
    copyLinkWithToast(
      publicAppUrl(`/u/${encodeURIComponent(profile.nickname)}`),
      t('app.publicProfile.linkCopied'),
    );

  return (
    <div className="player-statistics public-profile">
      <BackLink to={user ? '/dashboard' : '/'} label={t('app.shell.home')} />
      <header className="public-scoreboard__masthead public-profile__masthead">
        <p>{t('app.publicProfile.eyebrow')}</p>
        <div className="public-profile__identity">
          <Avatar
            name={profile.nickname}
            src={profile.avatarUrl}
            className="public-profile__avatar"
          />
          <div>
            <h1>{profile.nickname}</h1>
            <span>{t('app.publicProfile.since', { date: since })}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            className="app-button app-button--secondary"
            onClick={() => void copyLink()}
          >
            <Link2 size={16} aria-hidden />
            {t('app.publicProfile.copyLink')}
          </Button>
        </div>
      </header>

      <StatisticsLedger
        voice="public"
        name={profile.nickname}
        statistics={profileStatistics(profile.history)}
        history={profile.history}
        recent={profile.recent}
        winTimes={profile.winTimes}
        winMethods={profile.winMethods}
      />
      <TournamentHistory title={t('app.playerStatistics.history')} history={profile.history} />
    </div>
  );
}
