import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ScanLine, Table, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { OrganizerStatisticsLedger } from '@/components/statistics/OrganizerStatisticsLedger';
import { Metric } from '@/components/ui/Metric';
import { RoundPath } from '@/components/tournament/RoundPath';
import { RoundTimer } from '@/components/tournament/RoundTimer';
import { DraftPodCard } from '@/features/tournaments/components/DraftPodCard';
import { StandingsActions } from '@/features/tournaments/components/StandingsActions';
import { TournamentImageSettings } from '@/features/tournaments/components/TournamentImageSettings';
import { ShareStandings } from '@/components/tournament/ShareStandings';
import { PodCard } from '@/components/tournament/PodCard';
import { OutcomeButtons } from '@/components/tournament/OutcomeButtons';
import { Standings } from '@/features/tournaments/components/Standings';
import { JoinPreview } from '@/features/showcase/sections/JoinPreview';
import { TournamentDuel } from '@/features/player/components/TournamentDuel';
import { PublicRound } from '@/features/public/components/PublicRound';
import { PublicScreen } from '@/features/public/components/PublicScreen';
import { showcaseBusyTournament } from '@/features/showcase/fixtures/tournaments';
import { showcaseDuels } from '@/features/showcase/fixtures/players';
import { JoinTicket } from '@/features/player/components/JoinTicket';
import { TournamentDeckChooser } from '@/features/decks/TournamentDeckChooser';
import { showcaseDecks } from '@/features/showcase/fixtures/decks';
import { InviteActions, InviteTicket } from '@/features/tournaments/components/InviteTicket';
import { OverviewBoard } from '@/features/tournaments/Overview';
import { QrScannerModal } from '@/components/tournament/QrScannerModal';
import { BattleLedger } from '@/components/tournament/BattleLedger';
import { StatisticsLedger } from '@/features/player/components/StatisticsLedger';
import { organizerHistory } from '@/domain/organizerHistory';
import { HostedHistory } from '@/features/profile/components/OrganizerHistory';
import { OwnProfileView } from '@/features/profile/ProfilePage';
import { PublicProfileView } from '@/features/public/PublicProfilePage';
import { CounterPage } from '@/features/counter/CounterPage';
import {
  ArrowGlyph,
  BalanceGlyph,
  CountUp,
  FlameTrail,
  KillTally,
  RoundPips,
  Sparkline,
  SwordLink,
} from '@/components/tournament/BattleGlyphs';
import { ScaledFrame, ShowcaseSection, Variant } from '@/features/showcase/ShowcaseSection';
import { ShowcaseTournamentProvider } from '@/features/showcase/providers';
import {
  showcasePublicProfile,
  showcasePlayerStatistics,
} from '@/features/showcase/fixtures/players';
import {
  podComplete,
  podEmpty,
  podReport,
  podPartial,
  roundActive,
  roundCompleted,
  roundDraft,
  showcaseJoinPreview,
  showcaseNames,
  showcasePlayersById,
  showcaseStandings,
  showcaseTournament,
} from '@/features/showcase/fixtures/tournaments';
import {
  showcaseEmptyStatistics,
  showcaseFullStatistics,
  showcaseWinMethodStatistics,
  showcaseOrganizerTournaments,
  showcaseStatistics,
} from '@/features/showcase/fixtures/organizer';
import { showcaseEventDetail, showcaseLeague } from '@/features/showcase/fixtures/events';
import { noop } from '@/features/showcase/sections/noop';

export function MetricsSection() {
  const { t } = useTranslation();
  return (
    <ShowcaseSection
      id="metrics"
      titleKey="app.showcase.metrics"
      sources={['Metric · src/components/ui/Metric.tsx']}
    >
      <div className="grid gap-5 lg:grid-cols-3">
        <Variant label="Metric">
          <div className="overview-board__metrics">
            <Metric label={t('app.tournament.activePlayers')} value={7} icon={Users} />
            <Metric label={t('app.tournament.rounds')} value="2/3" icon={Table} />
          </div>
        </Variant>
        <Variant label="Metric · trial">
          <div className="grid gap-3 sm:grid-cols-2">
            <Metric label={t('landing.trial.sampleGames')} value={24} icon={Users} />
            <Metric label={t('app.tournament.rounds')} value="2/3" />
          </div>
        </Variant>
        <Variant label="Metric · admin">
          <div className="grid gap-3">
            <Metric label={t('app.admin.metrics.accounts')} value={42} icon={Users} />
          </div>
        </Variant>
      </div>
    </ShowcaseSection>
  );
}

export function TournamentSection() {
  const { t } = useTranslation();
  const [deckArt, setDeckArt] = useState(showcaseDecks[0].commanderImage);
  const [qrOpen, setQrOpen] = useState(false);
  const draftPod = roundDraft.pods[1];
  return (
    <ShowcaseTournamentProvider>
      <ShowcaseSection
        id="tournament"
        titleKey="app.showcase.tournament"
        sources={[
          'RoundPath · src/components/tournament/RoundPath.tsx',
          'RoundTimer, DraftPodCard, PodCard, OutcomeButtons, Standings · src/features/tournaments/components/',
          'InviteTicket, PublicLinkPanel, QrScannerModal · src/features/tournaments/components/',
          'OverviewBoard · src/features/tournaments/Overview.tsx',
        ]}
      >
        <Variant label="RoundTimer">
          <div className="flex flex-wrap items-center gap-6">
            <span className="showcase-inline">
              <RoundTimer round={roundDraft} />
              <small>{t('app.showcase.notStarted')}</small>
            </span>
            <span className="showcase-inline">
              <RoundTimer round={roundActive} />
              <small>{t('app.showcase.running')}</small>
            </span>
            <span className="showcase-inline">
              <RoundTimer round={roundCompleted} />
              <small>{t('app.showcase.stopped')}</small>
            </span>
          </div>
          <p className="showcase-note">{t('app.showcase.timerNote')}</p>
        </Variant>
        <Variant label="RoundPath">
          <div className="app-panel">
            <RoundPath
              rounds={[roundCompleted, roundActive]}
              planned={3}
              selectedId={roundActive.id}
              onOpen={noop}
            />
          </div>
          <div className="app-panel">
            <RoundPath
              rounds={[roundCompleted, roundActive]}
              planned={6}
              selectedId={roundActive.id}
              onOpen={noop}
            />
          </div>
        </Variant>
        <Variant label="DraftPodCard" className="showcase-draft">
          <div className="rounds-deck__tables">
            <DraftPodCard
              pod={roundDraft.pods[0]}
              pods={[roundDraft.pods[0], draftPod]}
              names={showcaseNames}
              players={showcasePlayersById}
              movingPlayer={roundDraft.pods[0].playerIds[0]}
              isDropTarget={false}
              onDragStart={noop}
              onDragEnter={noop}
              onDragEnd={noop}
              onDrop={noop}
              onSelect={noop}
              onMove={noop}
            />
            <DraftPodCard
              pod={draftPod}
              pods={[roundDraft.pods[0], draftPod]}
              names={showcaseNames}
              players={showcasePlayersById}
              draggedPlayer={draftPod.playerIds[0]}
              isDropTarget
              onDragStart={noop}
              onDragEnter={noop}
              onDragEnd={noop}
              onDrop={noop}
              onSelect={noop}
              onMove={noop}
            />
          </div>
        </Variant>
        <Variant label="PodCard" className="showcase-pods">
          <div className="rounds-deck__tables">
            {[
              [podEmpty, t('app.showcase.noResults')],
              [podPartial, t('app.showcase.partial')],
              [podComplete, t('app.showcase.complete')],
            ].map(([pod, label]) => (
              <div key={label as string} className="grid content-start gap-2">
                <small className="showcase-note m-0">{label as string}</small>
                <PodCard
                  tournamentId={showcaseTournament.id}
                  roundId={roundActive.id}
                  pod={pod as typeof podEmpty}
                  names={showcaseNames}
                  players={showcasePlayersById}
                  readOnly={false}
                  editable={false}
                  roundStartedAt={
                    pod === podComplete ? roundCompleted.startedAt : roundActive.startedAt
                  }
                />
              </div>
            ))}
            <div className="grid content-start gap-2">
              <small className="showcase-note m-0">{t('app.showcase.editable')}</small>
              <PodCard
                tournamentId={showcaseTournament.id}
                roundId={roundActive.id}
                pod={podPartial}
                names={showcaseNames}
                players={showcasePlayersById}
                readOnly={false}
                editable
                roundStartedAt={roundActive.startedAt}
              />
            </div>
            <div className="grid content-start gap-2">
              <small className="showcase-note m-0">
                {t('app.tournament.tableReport.waiting')} · Life Counter
              </small>
              <PodCard
                tournamentId={showcaseTournament.id}
                roundId={roundActive.id}
                pod={{ ...podEmpty, id: 'pod-reported' }}
                names={showcaseNames}
                players={showcasePlayersById}
                readOnly={false}
                editable
                roundStartedAt={roundActive.startedAt}
                tracksFirstBlood
                winMethods={['combat', 'combo']}
                report={podReport}
                onSave={() => t('app.tournament.saveStatus.saved')}
              />
            </div>
            {['Dual Commander', 'Archenemy'].map((format) => (
              <div key={format} className="grid content-start gap-2">
                <small className="showcase-note m-0">
                  {t('app.showcase.editable')} · {format}
                </small>
                <PodCard
                  tournamentId={showcaseTournament.id}
                  roundId={roundActive.id}
                  pod={{ ...podEmpty, id: `pod-${format.replace(' ', '-')}` }}
                  names={showcaseNames}
                  players={showcasePlayersById}
                  readOnly={false}
                  editable
                  roundStartedAt={roundActive.startedAt}
                  winMethods={['combat', 'combo']}
                  format={format}
                />
              </div>
            ))}
          </div>
        </Variant>
        <Variant label="PublicRound" className="showcase-public-round">
          <PublicRound
            tournament={showcaseBusyTournament}
            round={showcaseBusyTournament.rounds[1]}
            youId="p-ana"
          />
        </Variant>
        <Variant label="PublicScreen" className="showcase-screen">
          <ScaledFrame width={1600} height={900} scale={0.6}>
            <PublicScreen
              tournament={showcaseBusyTournament}
              closeTo="#tournament"
              onRefresh={noop}
            />
          </ScaledFrame>
        </Variant>
        <Variant label="TournamentDuel" className="showcase-duel">
          {showcaseDuels.map(({ tournament, spot }) => (
            <TournamentDuel
              key={tournament.id}
              tournament={tournament}
              spot={spot}
              onChooseDeck={noop}
            />
          ))}
        </Variant>
        <Variant label="OutcomeButtons">
          <div className="grid gap-3">
            {([undefined, 'win', 'loss', 'draw'] as const).map((outcome) => (
              <div key={outcome ?? 'none'} className="flex flex-wrap items-center gap-3">
                <code className="w-12 text-xs">{outcome ?? '—'}</code>
                <OutcomeButtons playerId={`showcase-${outcome ?? 'none'}`} outcome={outcome} />
              </div>
            ))}
          </div>
        </Variant>
        <Variant label="Standings">
          <Standings />
        </Variant>
        <Variant label="ShareStandings">
          <ShareStandings
            tournament={{ ...showcaseTournament, imageUrl: '/og-image.png' }}
            rows={showcaseStandings}
          />
        </Variant>
        <Variant label="TournamentImageSettings">
          <TournamentImageSettings
            tournament={{ ...showcaseTournament, imageUrl: '/og-image.png' }}
          />
        </Variant>
        <Variant label="StandingsActions">
          <div className="grid gap-4">
            {[undefined, '/og-image.png'].map((winnersImageUrl) => (
              <StandingsActions
                key={winnersImageUrl ?? 'none'}
                tournament={{ ...showcaseTournament, status: 'finalizado', winnersImageUrl }}
                rows={showcaseStandings}
              />
            ))}
          </div>
        </Variant>
        <Variant label="InviteTicket">
          <InviteTicket
            name={showcaseTournament.name}
            invitation={showcaseJoinPreview}
            actions={
              <InviteActions
                name={showcaseTournament.name}
                invitation={showcaseJoinPreview}
                onEnlarge={noop}
                onRotate={noop}
                onRevoke={noop}
              />
            }
          />
        </Variant>
        <Variant label="OverviewBoard">
          <OverviewBoard tournament={showcaseTournament} />
        </Variant>
        <Variant label="OverviewBoard · finalizado">
          <OverviewBoard tournament={{ ...showcaseTournament, status: 'finalizado' }} />
        </Variant>
        <Variant label="JoinTicket · JoinCodeForm">
          <JoinPreview />
        </Variant>
        <Variant label={`JoinTicket · ${t('app.join.success')}`} className="showcase-decks">
          <JoinTicket
            title={t('app.decks.pickTitle')}
            description={t('app.decks.pickHelp')}
            player={{ nickname: 'Ana' }}
            seated
            card={deckArt}
          >
            <p className="join-confirmation">
              <Check size={18} aria-hidden />
              {t('app.join.success')}
            </p>
            <div className="mt-5">
              <TournamentDeckChooser
                tournamentId={showcaseTournament.id}
                decks={showcaseDecks}
                currentDeckId={showcaseDecks[0].id}
                dismissLabel={t('app.decks.notNow')}
                onSelect={(deck) => setDeckArt(deck?.commanderImage)}
                onDone={noop}
              />
            </div>
          </JoinTicket>
        </Variant>
        <Variant label="QrScannerModal">
          <Button
            type="button"
            className="app-button app-button--secondary"
            onClick={() => setQrOpen(true)}
          >
            <ScanLine size={16} aria-hidden="true" />
            {t('app.showcase.openQr')}
          </Button>
          {qrOpen && <QrScannerModal preview onClose={() => setQrOpen(false)} onScan={noop} />}
        </Variant>
      </ShowcaseSection>
    </ShowcaseTournamentProvider>
  );
}

export function StatisticsSection() {
  const { t } = useTranslation();
  const glyphs = [
    [
      'CountUp',
      <strong className="text-3xl" key="c">
        <CountUp value={128} />
      </strong>,
    ],
    ['KillTally', <KillTally count={13} key="k" />],
    ['FlameTrail', <FlameTrail count={5} key="f" />],
    ['RoundPips', <RoundPips count={12} key="r" />],
    ['SwordLink', <SwordLink key="s" />],
    ['BalanceGlyph', <BalanceGlyph difference={2} key="b" />],
    ['ArrowGlyph +', <ArrowGlyph value={4} key="a1" />],
    ['ArrowGlyph −', <ArrowGlyph value={-3} key="a2" />],
    ['ArrowGlyph 0', <ArrowGlyph value={0} key="a3" />],
    ['Sparkline', <Sparkline scores={[3, 5, 4, 7, 6]} key="sp" />],
  ] as const;
  return (
    <ShowcaseSection
      id="statistics"
      titleKey="app.showcase.statistics"
      sources={[
        'BattleLedger · src/components/tournament/BattleLedger.tsx',
        'BattleGlyphs · src/components/tournament/BattleGlyphs.tsx',
        'StatisticsLedger · src/features/player/components/StatisticsLedger.tsx',
        'OrganizerStatisticsLedger · src/components/statistics/OrganizerStatisticsLedger.tsx',
        'HostedHistory · src/features/profile/components/OrganizerHistory.tsx',
        'PublicProfileView · src/features/public/PublicProfilePage.tsx',
      ]}
    >
      <Variant label="BattleGlyphs">
        <ul className="showcase-glyphs">
          {glyphs.map(([name, glyph]) => (
            <li key={name}>
              {glyph}
              <code>{name}</code>
            </li>
          ))}
        </ul>
        <p className="showcase-note">{t('app.showcase.arrowNote')}</p>
      </Variant>
      <Variant label={`BattleLedger · ${t('app.showcase.complete')}`}>
        <BattleLedger
          statistics={showcaseFullStatistics}
          winMethods={showcaseWinMethodStatistics}
        />
      </Variant>
      <Variant label={`BattleLedger · ${t('app.common.round', { number: 1 })}`}>
        <BattleLedger statistics={showcaseStatistics} />
      </Variant>
      <Variant label={`BattleLedger · ${t('app.showcase.noResults')}`}>
        <BattleLedger statistics={showcaseEmptyStatistics} />
      </Variant>
      <Variant label="OrganizerStatisticsLedger">
        <div className="organizer-statistics">
          <OrganizerStatisticsLedger tournaments={showcaseOrganizerTournaments} />
        </div>
      </Variant>
      <Variant label={`OrganizerStatisticsLedger · ${t('app.events.short')}`}>
        <div className="organizer-statistics">
          <OrganizerStatisticsLedger tournaments={showcaseLeague} />
        </div>
      </Variant>
      <Variant label="HostedHistory">
        <HostedHistory
          entries={organizerHistory(
            [...showcaseOrganizerTournaments, ...showcaseEventDetail.tournaments],
            [{ ...showcaseEventDetail, status: 'ended' }],
          )}
        />
      </Variant>
      <Variant label={`OwnProfileView · ${t('app.profile.roles.organizer')}`}>
        <OwnProfileView
          nickname="Organizador demo"
          memberSince="2026-10-08T00:00:00Z"
          statistics={
            <div className="organizer-statistics">
              <OrganizerStatisticsLedger tournaments={showcaseOrganizerTournaments} />
            </div>
          }
          history={<HostedHistory entries={organizerHistory(showcaseOrganizerTournaments, [])} />}
        />
      </Variant>
      <Variant label="StatisticsLedger">
        <StatisticsLedger name="Ana Rojas" {...showcasePlayerStatistics} />
      </Variant>
      <Variant label="StatisticsLedger · +24">
        <StatisticsLedger
          name="Ana Rojas"
          {...showcasePlayerStatistics}
          statistics={{
            ...showcasePlayerStatistics.statistics,
            roundsPlayed: 96,
            wins: 51,
            draws: 7,
            losses: 38,
          }}
          history={[]}
          recent={[]}
          winTimes={undefined}
          winMethods={[]}
          table={{
            games: 3,
            averageMulligans: 0,
            firstGames: 0,
            firstWins: 0,
            averageSeconds: 14,
            outs: [{ reason: 'life', count: 2 }],
          }}
        />
      </Variant>
      <Variant label="PublicProfileView">
        <PublicProfileView profile={showcasePublicProfile} />
      </Variant>
    </ShowcaseSection>
  );
}

export function CounterSection() {
  return (
    <ShowcaseSection
      id="counter"
      titleKey="app.shell.counter"
      sources={['CounterPage · src/features/counter/CounterPage.tsx']}
    >
      <Variant label="CounterPage">
        <div className="showcase-counter">
          <CounterPage />
        </div>
      </Variant>
    </ShowcaseSection>
  );
}
