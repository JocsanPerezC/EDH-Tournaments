import { useId, type ReactNode } from 'react';
import { BarChart3, ExternalLink, History, Layers } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { PublicProfile } from '@/data/publicProfileRepository';
import { DeckCard } from '@/components/decks/DeckCard';
import { useDeckFilters } from '@/components/decks/useDeckFilters';
import { PageLine } from '@/components/layout/PageLine';
import { Avatar } from '@/components/ui/Avatar';
import { ListToolbar, NoMatches } from '@/components/ui/ListToolbar';
import { TabList } from '@/components/ui/TabList';
import { profileStatistics } from '@/domain/publicProfile';
import { PlayerHistoryLists } from '@/features/player/components/PlayerHistory';
import { StatisticsLedger } from '@/features/player/components/StatisticsLedger';
import { deckSource } from '@/lib/decks/deckValidation';

const VIEWS = ['statistics', 'history', 'decks'] as const;
type View = (typeof VIEWS)[number];

/**
 * Un jugador, igual en la página propia y en la de los demás: el apodo en la línea de arriba y,
 * debajo, la foto con sus números al lado. Lo que se hace con esa persona (agregarla, responderle)
 * va al final.
 */
export function PlayerCover({
  nickname,
  avatarUrl,
  since,
  totals,
  note,
  side,
  children,
}: {
  nickname: string;
  avatarUrl?: string;
  /** Desde cuándo está, ya escrito. */
  since?: string;
  /** Falta mientras carga, si es privado o si no juega: queda la foto con la fecha. */
  totals?: Record<'tournamentsPlayed' | 'wins' | 'podiums', number>;
  /** Una línea más, debajo de la foto. */
  note?: ReactNode;
  /** Botones de icono, en la línea del apodo. */
  side?: ReactNode;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const figures = totals && [
    [t('app.playerHistory.tournaments'), totals.tournamentsPlayed],
    [t('app.playerStatistics.wins'), totals.wins],
    [t('app.playerStatistics.podiums'), totals.podiums],
  ];
  return (
    <>
      <PageLine title={<h1>{nickname}</h1>} side={side} />
      <div className="page-zone page-cover player-cover">
        <Avatar name={nickname} src={avatarUrl} className="public-profile__avatar" />
        <div className="player-cover__text">
          {since && <p>{since}</p>}
          {figures && (
            <dl>
              {figures.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        {note && <p className="player-cover__note">{note}</p>}
        {children && <div className="player-cover__actions">{children}</div>}
      </div>
    </>
  );
}

/**
 * Estadísticas, historial y, si juega, mazos en pestañas; la elegida queda en la dirección
 * (`?view=`).
 */
export function PlayerTabs({
  nickname,
  statistics,
  history,
  decks,
}: { nickname: string; decks?: ReactNode } & Record<Exclude<View, 'decks'>, ReactNode>) {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const id = useId();
  const panels: Partial<Record<View, ReactNode>> = { statistics, history, decks };
  const view = VIEWS.find((key) => key === params.get('view') && panels[key]) ?? 'statistics';
  const tabs = [
    { key: 'statistics' as const, label: t('app.shell.statistics'), icon: BarChart3 },
    { key: 'history' as const, label: t('app.friends.player.history'), icon: History },
    { key: 'decks' as const, label: t('app.friends.player.decks'), icon: Layers },
  ];
  return (
    <>
      <div className="page-zone page-zone--tabs">
        <TabList<View>
          id={id}
          label={t('app.friends.player.tabs', { name: nickname })}
          value={view}
          onChange={(key) => setParams({ view: key }, { replace: true })}
          tabs={tabs.filter(({ key }) => panels[key])}
        />
      </div>
      <div id={id} role="tabpanel" aria-labelledby={`${id}-${view}`} className="player-panel">
        {panels[view]}
      </div>
    </>
  );
}

export function ProfileStatistics({ profile }: { profile: PublicProfile }) {
  return (
    <StatisticsLedger
      voice="public"
      name={profile.nickname}
      statistics={profileStatistics(profile.history)}
      history={profile.history}
      recent={profile.recent}
      winTimes={profile.winTimes}
      winMethods={profile.winMethods}
    />
  );
}

export function ProfileHistory({ profile }: { profile: PublicProfile }) {
  const { t } = useTranslation();
  if (!profile.history.length)
    return <EmptyPanel icon={<History />}>{t('app.friends.player.noHistory')}</EmptyPanel>;
  return <PlayerHistoryLists history={profile.history} events={[]} />;
}

/** Los mazos de otra persona: solo se abren en su sitio. */
export function ProfileDecks({ profile }: { profile: PublicProfile }) {
  const { t } = useTranslation();
  const list = useDeckFilters(profile.decks);
  if (!profile.decks.length)
    return <EmptyPanel icon={<Layers />}>{t('app.friends.player.noDecks')}</EmptyPanel>;
  return (
    <>
      <ListToolbar
        list={list}
        searchLabel={t('app.decks.filters.search')}
        totalLabel={t('app.decks.filters.total', { count: profile.decks.length })}
      />
      {!list.visible.length && (
        <NoMatches list={list}>{t('app.decks.filters.noMatches')}</NoMatches>
      )}
      <ul className="deck-grid">
        {list.visible.map(({ url, ...deck }, index) => {
          const open = t(`app.decks.open.${deckSource(url)}`);
          return (
            <li key={index}>
              <DeckCard {...deck}>
                <a
                  className="app-button app-button--icon app-button--quiet"
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${open}: ${deck.name}`}
                  title={open}
                >
                  <ExternalLink size={18} aria-hidden />
                </a>
              </DeckCard>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function EmptyPanel({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="app-empty-state">
      <span aria-hidden="true">{icon}</span>
      <p>{children}</p>
    </div>
  );
}
