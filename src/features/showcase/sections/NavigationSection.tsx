import type { Tournament } from '@/domain/types';
import { useTranslation } from 'react-i18next';
import { LayoutDashboard, ShieldCheck, Trophy, Users } from 'lucide-react';
import { AuthenticatedShell } from '@/components/layout/AuthenticatedShell';
import { PageLine } from '@/components/layout/PageLine';
import { SectionTabs } from '@/components/layout/SectionTabs';
import { tournamentNavigation } from '@/components/layout/tournamentNavigation';
import { NavigationLink } from '@/components/layout/NavigationLink';
import { Header } from '@/components/layout/PublicHeader';
import { Dashboard } from '@/features/dashboard/Dashboard';
import { OrganizerHome } from '@/features/dashboard/components/OrganizerHome';
import { NewTournamentForm } from '@/features/tournaments/components/NewTournamentForm';
import { AppSettingsPage } from '@/features/profile/AppSettingsPage';
import { MyDataDocument } from '@/features/profile/MyDataPage';
import { PlayerHistoryLists } from '@/features/player/components/PlayerHistory';
import { LandingHeader } from '@/features/landing/components/LandingHeader';
import { ScaledFrame, ShowcaseSection, Variant } from '@/features/showcase/ShowcaseSection';
import { ShowcaseAuthProvider, ShowcaseTournamentProvider } from '@/features/showcase/providers';
import {
  showcaseMyData,
  showcasePlayerEvents,
  showcasePlayerStatistics,
} from '@/features/showcase/fixtures/players';
import { showcaseEvents, showcaseVenues } from '@/features/showcase/fixtures/events';
import {
  showcasePlayers,
  roundCompleted,
  roundDraft,
  showcaseTournament,
} from '@/features/showcase/fixtures/tournaments';
import { showcaseOrganizerTournaments } from '@/features/showcase/fixtures/organizer';

export function NavigationSection() {
  const { t } = useTranslation();
  return (
    <ShowcaseSection
      id="navigation"
      titleKey="app.showcase.navigation"
      sources={[
        'AuthenticatedShell, AppTopbar, SectionTabs, NavigationLink · src/components/layout/',
        'Header · src/components/layout/PublicHeader.tsx',
        '.landing-menu · src/features/landing/components/LandingHeader.tsx',
      ]}
    >
      <Variant label="NavigationLink">
        <nav className="showcase-nav-sample" aria-label={t('app.showcase.navigation')}>
          <NavigationLink
            item={{ to: '/muestrario', label: t('app.showcase.active'), icon: LayoutDashboard }}
          />
          <NavigationLink
            item={{ to: '/dashboard', label: t('app.showcase.inactive'), icon: Trophy }}
          />
          <NavigationLink
            item={{ to: '/admin', label: 'accent', icon: ShieldCheck, accent: true }}
          />
          <NavigationLink
            item={{ to: '/dashboard', label: 'compact', compactLabel: 'compact', icon: Users }}
            compact
          />
        </nav>
      </Variant>
      <Variant label="AuthenticatedShell">
        <ScaledFrame height={620} scale={0.55}>
          <ShowcaseAuthProvider>
            <AuthenticatedShell wide inside="tournament">
              <PageLine
                title={<h1>{showcaseTournament.name}</h1>}
                tabs={
                  <SectionTabs
                    label={t('app.shell.tournamentNavigation')}
                    items={tournamentNavigation(showcaseTournament)}
                  />
                }
              />
              <div className="app-panel">{t('app.showcase.shellContent')}</div>
            </AuthenticatedShell>
          </ShowcaseAuthProvider>
        </ScaledFrame>
      </Variant>
      <Variant label={`AuthenticatedShell · ${t('app.shell.history')}`}>
        <ScaledFrame height={900} scale={0.55}>
          <ShowcaseAuthProvider player>
            <AuthenticatedShell>
              <PlayerHistoryLists
                history={showcasePlayerStatistics.history}
                events={showcasePlayerEvents}
              />
            </AuthenticatedShell>
          </ShowcaseAuthProvider>
        </ScaledFrame>
      </Variant>
      <Variant label={`PlayerHistoryLists · ${t('app.showcase.noResults')}`}>
        <PlayerHistoryLists history={[]} events={[]} />
      </Variant>
      <div className="grid gap-5">
        {(
          [
            ['results', [showcaseTournament]],
            ['start', [{ ...showcaseTournament, rounds: [roundCompleted, roundDraft] }]],
            [
              'players',
              [{ ...showcaseTournament, rounds: [], players: showcasePlayers.slice(0, 2) }],
            ],
            [
              'close',
              [
                {
                  ...showcaseTournament,
                  plannedRounds: 1,
                  rounds: [roundCompleted],
                },
              ],
            ],
            ['noActive', [{ ...showcaseTournament, status: 'finalizado' }]],
          ] as Array<[string, Tournament[]]>
        ).map(([state, tournaments]) => (
          <Variant key={state} label={`Dashboard · Inicio (${state})`}>
            <ScaledFrame height={state === 'noActive' ? 760 : 480} scale={0.7}>
              <ShowcaseAuthProvider>
                <ShowcaseTournamentProvider tournaments={tournaments}>
                  <Dashboard />
                </ShowcaseTournamentProvider>
              </ShowcaseAuthProvider>
            </ScaledFrame>
          </Variant>
        ))}
      </div>
      <Variant label="Dashboard · tournament-ticket">
        <ShowcaseAuthProvider>
          <ShowcaseTournamentProvider
            tournaments={[
              { ...showcaseTournament, imageUrl: '/og-image.png' },
              { ...showcaseTournament, id: 'showcase-plain', status: 'finalizado' },
            ]}
          >
            <Dashboard view="tournaments" />
          </ShowcaseTournamentProvider>
        </ShowcaseAuthProvider>
      </Variant>
      <Variant label={`OrganizerHome · ${t('app.organizerDashboard.week')}`}>
        <OrganizerHome tournaments={[showcaseTournament]} ready events={showcaseEvents} />
      </Variant>
      <Variant label={`OrganizerHome · ${t('app.organizerDashboard.welcome')}`}>
        <OrganizerHome tournaments={[]} ready events={[]} />
      </Variant>
      <Variant label="AppSettingsPage">
        <ShowcaseAuthProvider>
          <AppSettingsPage />
        </ShowcaseAuthProvider>
      </Variant>
      <Variant label="MyDataDocument">
        <MyDataDocument data={showcaseMyData} />
      </Variant>
      <Variant label="NewTournamentForm · repetir">
        <ScaledFrame height={1300} scale={0.55}>
          <ShowcaseAuthProvider>
            <ShowcaseTournamentProvider>
              <NewTournamentForm
                venues={showcaseVenues}
                source={{
                  ...showcaseTournament,
                  // Un jugador con cuenta, para ver el aviso de los que deben unirse con el enlace.
                  players: showcaseTournament.players.map((player, index) =>
                    index === 0 ? { ...player, profileId: 'cuenta-demo' } : player,
                  ),
                }}
              />
            </ShowcaseTournamentProvider>
          </ShowcaseAuthProvider>
        </ScaledFrame>
      </Variant>
      <Variant label="Dashboard · Mis torneos">
        <ScaledFrame height={760} scale={0.6}>
          <ShowcaseAuthProvider>
            <ShowcaseTournamentProvider tournaments={showcaseOrganizerTournaments}>
              <Dashboard view="tournaments" />
            </ShowcaseTournamentProvider>
          </ShowcaseAuthProvider>
        </ScaledFrame>
      </Variant>
      <div className="grid gap-5 lg:grid-cols-2">
        <Variant label={`Header · ${t('app.showcase.signedIn')}`}>
          <ScaledFrame height={110} scale={0.45}>
            <ShowcaseAuthProvider>
              <Header />
            </ShowcaseAuthProvider>
          </ScaledFrame>
        </Variant>
        <Variant label={`Header · ${t('app.showcase.signedOut')}`}>
          <ScaledFrame height={110} scale={0.45}>
            <ShowcaseAuthProvider signedIn={false}>
              <Header />
            </ShowcaseAuthProvider>
          </ScaledFrame>
        </Variant>
      </div>
      <div className="grid gap-5 lg:grid-cols-[2fr_1fr]">
        <Variant label="LandingHeader">
          <ScaledFrame height={110} scale={0.5}>
            <ShowcaseAuthProvider signedIn={false}>
              <LandingHeader />
            </ShowcaseAuthProvider>
          </ScaledFrame>
        </Variant>
        <Variant label=".landing-menu">
          <ScaledFrame width={390} height={360} scale={0.8}>
            <iframe
              className="showcase-iframe"
              src="/"
              title={t('app.showcase.landingFrame')}
              loading="lazy"
            />
          </ScaledFrame>
          <p className="showcase-note">{t('app.showcase.menuHint')}</p>
        </Variant>
      </div>
    </ShowcaseSection>
  );
}
