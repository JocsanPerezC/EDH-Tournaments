import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AuthenticatedShell } from '@/components/layout/AuthenticatedShell';
import { PlayerCardBody } from '@/components/player/PlayerCard';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { CompleteRolePage } from '@/features/auth/CompleteRolePage';
import { AddFriendModal } from '@/features/friends/components/AddFriendModal';
import { FriendsBoard } from '@/features/friends/components/FriendsBoard';
import { LatestList } from '@/features/player/components/LatestList';
import { profileStatistics } from '@/domain/publicProfile';
import { PlayerProfileView } from '@/features/player/PlayerProfilePage';
import {
  ProfileDecks,
  ProfileHistory,
  ProfileStatistics,
} from '@/features/player/components/PlayerProfile';
import { AccessPage } from '@/features/profile/AccessPage';
import { AppSettingsPage } from '@/features/profile/AppSettingsPage';
import { HelpPage } from '@/features/profile/HelpPage';
import { PreferencesPage } from '@/features/profile/PreferencesPage';
import { PrivacySettingsPage } from '@/features/profile/PrivacySettingsPage';
import { ProfileDataPage } from '@/features/profile/ProfileDataPage';
import { OwnProfileView } from '@/features/profile/ProfilePage';
import { ScaledFrame, ShowcaseSection, Variant } from '@/features/showcase/ShowcaseSection';
import {
  showcaseFriendCard,
  showcaseFriends,
  showcaseNoFriends,
  showcasePrivateCard,
} from '@/features/showcase/fixtures/friends';
import { showcaseEvents, showcaseVenues } from '@/features/showcase/fixtures/events';
import {
  showcaseLastTournament,
  showcasePublicProfile,
} from '@/features/showcase/fixtures/players';
import { ShowcaseAuthProvider } from '@/features/showcase/providers';
import { noop } from '@/features/showcase/sections/noop';

/** Amigos, la ficha y la página de un jugador, y Ajustes. */
export function PlayerSection() {
  const { t } = useTranslation();
  const [open, setOpen] = useState<'add' | 'friend' | 'private'>();
  const card = open === 'private' ? showcasePrivateCard : showcaseFriendCard;
  const close = () => setOpen(undefined);
  return (
    <ShowcaseSection
      id="player"
      titleKey="app.showcase.player"
      sources={[
        'FriendsBoard, AddFriendModal · src/features/friends/components/',
        'PlayerCard, FriendActions · src/components/player/',
        'LatestList · src/features/player/components/',
        'PlayerProfileView · src/features/player/PlayerProfilePage.tsx',
        'OwnProfileView · src/features/profile/ProfilePage.tsx',
        'AppSettingsPage · src/features/profile/',
        'CompleteRolePage · src/features/auth/',
      ]}
    >
      <ShowcaseAuthProvider player>
        <div className="flex flex-wrap gap-3">
          {(
            [
              ['add', t('app.friends.add')],
              ['friend', 'PlayerCard'],
              ['private', `PlayerCard · ${t('app.friends.privateProfile')}`],
            ] as const
          ).map(([key, label]) => (
            <Button
              key={key}
              type="button"
              variant="outline"
              className="app-button app-button--secondary"
              onClick={() => setOpen(key)}
            >
              {label}
            </Button>
          ))}
        </div>
        {open === 'add' && (
          <AddFriendModal
            suggestions={showcaseFriends.suggestions}
            onClose={close}
            onChange={noop}
          />
        )}
        {(open === 'friend' || open === 'private') && (
          <Modal
            title={card.nickname}
            description={t('app.friends.player.joined', { date: '2026' })}
            dialogClassName="player-card"
            onClose={close}
          >
            <Avatar name={card.nickname} className="player-card__avatar" />
            <PlayerCardBody card={card} canAdd onChange={noop} />
          </Modal>
        )}
        <Variant label="LatestList" className="showcase-latest">
          <LatestList
            activity={{ venues: showcaseVenues.slice(1), event: showcaseEvents[0] }}
            {...showcaseLastTournament}
          />
        </Variant>
        <Variant label={`LatestList · ${t('app.showcase.noResults')}`}>
          <LatestList activity={{ venues: [] }} />
        </Variant>
        <Variant label="FriendsBoard" className="showcase-friends">
          <FriendsBoard list={showcaseFriends} onChange={noop} />
        </Variant>
        <Variant label={`FriendsBoard · ${t('app.showcase.noResults')}`}>
          <FriendsBoard list={showcaseNoFriends} onChange={noop} />
        </Variant>
        <Variant label="PlayerProfileView" className="showcase-friend">
          <div className="public-profile player-profile">
            <PlayerProfileView card={showcaseFriendCard} onChange={noop} />
          </div>
        </Variant>
        <Variant label={`PlayerProfileView · ${t('app.friends.privateProfile')}`}>
          <div className="public-profile player-profile">
            <PlayerProfileView card={showcasePrivateCard} onChange={noop} />
          </div>
        </Variant>
        <Variant label="OwnProfileView" className="showcase-own-profile">
          <OwnProfileView
            nickname={showcasePublicProfile.nickname}
            memberSince={showcasePublicProfile.memberSince}
            visibility="friends"
            totals={profileStatistics(showcasePublicProfile.history)}
            statistics={<ProfileStatistics profile={showcasePublicProfile} />}
            history={<ProfileHistory profile={showcasePublicProfile} />}
            decks={<ProfileDecks profile={showcasePublicProfile} />}
          />
        </Variant>
        <Variant label="AppSettingsPage" className="showcase-settings">
          <AppSettingsPage />
        </Variant>
        <Variant label={`AuthenticatedShell · ${t('app.friends.title')}`}>
          <ScaledFrame height={900} scale={0.55}>
            <AuthenticatedShell>
              <FriendsBoard list={showcaseFriends} onChange={noop} />
            </AuthenticatedShell>
          </ScaledFrame>
        </Variant>
        {[ProfileDataPage, PrivacySettingsPage, AccessPage, PreferencesPage, HelpPage].map(
          (Page, index) => (
            <Variant key={index} label={t('app.settings.title')} className="showcase-setting">
              <Page />
            </Variant>
          ),
        )}
      </ShowcaseAuthProvider>
      <ShowcaseAuthProvider newAccount>
        <Variant label={t('app.auth.setupTitle')}>
          <CompleteRolePage />
        </Variant>
      </ShowcaseAuthProvider>
    </ShowcaseSection>
  );
}
