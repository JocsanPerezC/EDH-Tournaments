import type { ComponentProps, ReactNode } from 'react';
import { Pencil } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Layout } from '@/components/layout/Layout';
import { Button } from '@/components/ui/button';
import { useMemberSince } from '@/components/player/useMemberSince';
import { ShareButton } from '@/components/ui/ShareButton';
import type { ProfileVisibility } from '@/domain/publicProfile';
import { DecksPanel } from '@/features/decks/DecksPanel';
import { OwnRecord } from '@/features/player/components/OwnRecord';
import { PlayerCover, PlayerTabs } from '@/features/player/components/PlayerProfile';
import { usePlayerRecord } from '@/features/player/usePlayerRecord';
import { OrganizerHistory } from '@/features/profile/components/OrganizerHistory';
import { OrganizerStatistics } from '@/features/profile/components/OrganizerStatistics';
import { getUserProfile } from '@/lib/account/userProfile';
import { useProfileVisibility } from '@/lib/account/useProfileVisibility';
import { publicAppUrl } from '@/lib/publicUrl';
import { useAuth } from '@/state/AuthContext';
import { useTournaments } from '@/state/TournamentContext';

/**
 * /perfil: la página propia. La de quien juega tiene además sus mazos, y los demás ven lo público;
 * la de quien organiza solo la ve su dueño.
 */
export function ProfilePage() {
  const { configured, isAdmin, isPlayer, loading, user } = useAuth();
  if (configured && !loading && !user) return <Navigate to="/login" replace />;
  if (!loading && isAdmin) return <Navigate to="/configuracion/perfil" replace />;
  // Mientras carga la sesión no se piden datos.
  return <Layout>{loading ? null : isPlayer ? <OwnProfile /> : <OrganizerProfile />}</Layout>;
}

function OwnProfile() {
  const { user } = useAuth();
  const { nickname, avatarUrl } = getUserProfile(user);
  const [visibility] = useProfileVisibility(user?.id);
  const { record, retry } = usePlayerRecord();
  return (
    <OwnProfileView
      nickname={nickname}
      avatarUrl={avatarUrl}
      memberSince={user?.created_at}
      visibility={visibility}
      totals={record?.statistics}
      statistics={
        <OwnRecord view="statistics" nickname={nickname} record={record} onRetry={retry} />
      }
      history={<OwnRecord view="history" nickname={nickname} record={record} onRetry={retry} />}
      decks={<DecksPanel />}
    />
  );
}

function OrganizerProfile() {
  const { configured, user } = useAuth();
  const { tournaments } = useTournaments();
  // Sin cuentas (modo demo), todos son suyos.
  const own = configured
    ? tournaments.filter((tournament) => tournament.ownerId === user?.id)
    : tournaments;
  const { nickname, avatarUrl } = getUserProfile(user);
  return (
    <OwnProfileView
      nickname={nickname}
      avatarUrl={avatarUrl}
      memberSince={user?.created_at}
      statistics={<OrganizerStatistics tournaments={own} />}
      history={<OrganizerHistory tournaments={own} />}
    />
  );
}

/** La página propia; exportada también para el muestrario. Los mazos se editan aquí mismo. */
export function OwnProfileView({
  nickname,
  avatarUrl,
  memberSince,
  visibility,
  totals,
  statistics,
  history,
  decks,
}: {
  nickname: string;
  avatarUrl?: string;
  memberSince?: string;
  /** Quién puede verla; falta mientras carga y en la de quien organiza, que no se comparte. */
  visibility?: ProfileVisibility;
  /** Sus números, si juega. */
  totals?: ComponentProps<typeof PlayerCover>['totals'];
  statistics: ReactNode;
  history: ReactNode;
  /** Solo los tiene quien juega. */
  decks?: ReactNode;
}) {
  const { t } = useTranslation();
  const since = useMemberSince();
  return (
    <div className="player-statistics public-profile player-profile">
      <PlayerCover
        nickname={nickname}
        avatarUrl={avatarUrl}
        since={memberSince && since(memberSince)}
        totals={totals}
        note={
          visibility && (
            <>
              {t(`app.friends.player.seenBy.${visibility}`)}{' '}
              <Link to="/configuracion/privacidad">{t('app.friends.player.change')}</Link>
            </>
          )
        }
        side={
          <>
            <Button
              asChild
              variant="outline"
              className="app-button app-button--secondary app-button--icon"
            >
              <Link
                to="/configuracion/perfil"
                aria-label={t('app.friends.player.edit')}
                title={t('app.friends.player.edit')}
              >
                <Pencil size={18} aria-hidden="true" />
              </Link>
            </Button>
            {/* Con «Solo yo», el enlace no le mostraría nada a nadie. */}
            {visibility && visibility !== 'private' && (
              <ShareButton
                title={nickname}
                url={publicAppUrl(`/u/${encodeURIComponent(nickname)}`)}
              />
            )}
          </>
        }
      />
      <PlayerTabs nickname={nickname} statistics={statistics} history={history} decks={decks} />
    </div>
  );
}
