import { ArrowRight, Table, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CardArt } from '@/components/decks/CardArt';
import { ColorPips } from '@/components/decks/ColorPips';
import { outcomeLabel } from '@/components/tournament/outcomeLabel';
import { PublicTournamentLink } from '@/components/tournament/PublicTournamentLink';
import { SeatCard } from '@/components/tournament/TableSeats';
import { Button } from '@/components/ui/button';
import type { PlayerTournament } from '@/data/playerRepository';
import type { PlayerSpot } from '@/domain/playerSpot';

/** Un torneo en curso como se ve desde tu silla: tu carta delante y, enfrente, las de tus rivales. */
export function TournamentDuel({
  tournament,
  spot: found,
  onChooseDeck,
}: {
  tournament: PlayerTournament;
  spot?: PlayerSpot;
  onChooseDeck: () => void;
}) {
  const { t, i18n } = useTranslation();
  // Ya se jugaron todas sus rondas: solo falta que el organizador lo cierre (o el cierre
  // automático, 24 horas después de la última ronda).
  const awaitingClose = tournament.completedRounds >= tournament.plannedRounds;
  const spot = awaitingClose ? undefined : found;
  const table = spot?.table;
  const outcome = table?.outcome;
  const names = new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(
    table?.opponents.map((player) => player.name) ?? [],
  );
  const partner = spot?.partner;
  const waiting =
    spot &&
    !table &&
    (spot.resting
      ? t(partner ? 'app.pairs.youRest' : 'app.pairs.changingInfo.youRest')
      : tournament.freeTables
        ? t('app.freeTables.deckWaiting')
        : spot.round &&
          (spot.round.status === 'borrador'
            ? t('app.playerDashboard.roundDraft', { round: spot.round.number })
            : t('app.playerDashboard.waitingRound', { round: spot.round.number + 1 })));
  return (
    <section
      className={`duel${table ? '' : ' duel--alone'}${partner ? ' duel--pair' : ''}${
        outcome ? ` is-${outcome}` : ''
      }`}
      aria-labelledby={`tournament-${tournament.id}-title`}
    >
      <header>
        <span className={`duel__status${awaitingClose ? ' is-awaiting-close' : ''}`}>
          {t(
            awaitingClose
              ? 'app.playerDashboard.statusAwaitingClose'
              : 'app.playerDashboard.statusActive',
          )}
        </span>
        <h2 id={`tournament-${tournament.id}-title`}>{tournament.name}</h2>
        <p>
          {tournament.format} ·{' '}
          {!tournament.roundCount
            ? t('app.playerDashboard.notStarted')
            : tournament.freeTables
              ? t('app.freeTables.name')
              : t('app.playerDashboard.progress', {
                  current: tournament.roundCount,
                  total: tournament.plannedRounds,
                })}
        </p>
        {table && (
          <p className="duel__table">
            {outcome && <strong>{t(`app.playerDashboard.outcome.${outcome}`)}</strong>}
            <span>{t('app.common.table', { number: table.number })}</span>
          </p>
        )}
      </header>
      <div className="duel__cards">
        {table && (
          <ul>
            {table.opponents.map((player) => (
              <li key={player.id}>
                <SeatCard name={player.name} player={player} />
                <span className="duel__name" title={player.name}>
                  {player.name}
                </span>
              </li>
            ))}
          </ul>
        )}
        {table && partner && <span className="duel__against">{t('app.pairs.against')}</span>}
        <div className="duel__side">
          <div className="duel__mine">
            <CardArt
              image={tournament.deck?.commanderImage}
              alt={tournament.deck?.commander}
              eager
            />
            <span className="duel__name">{t('app.tournament.you')}</span>
          </div>
          {partner && (
            <div className="duel__mine duel__mine--partner">
              <SeatCard name={partner.name} player={partner} />
              <span className="duel__name" title={partner.name}>
                {partner.name}
              </span>
            </div>
          )}
        </div>
      </div>
      <div className="duel__facts">
        {(table || waiting) && (
          <p>
            <Table aria-hidden="true" />
            <span>
              {!table
                ? waiting
                : partner
                  ? t('app.pairs.withAndAgainst', { partner: partner.name, names })
                  : t('app.playerDashboard.withPlayers', { names })}
              {outcome && (
                <small>
                  {t('app.playerDashboard.tableResult', { outcome: outcomeLabel(outcome) })}
                </small>
              )}
            </span>
          </p>
        )}
        {spot?.rank !== undefined && (
          <p>
            <Trophy aria-hidden="true" />
            <span>
              {t('app.playerDashboard.standing', {
                place: t('app.playerDashboard.place', { rank: spot.rank }),
                count: spot.playerCount,
                points: spot.points,
              })}
            </span>
          </p>
        )}
        {/* Mazo del torneo: se elige o cambia hasta que empieza su primera ronda. */}
        <span className="duel__deck">
          <span>{t('app.decks.deckLabel')}</span>
          <strong>{tournament.deck?.name ?? t('app.decks.noDeck')}</strong>
          {tournament.deck?.commander && <ColorPips colors={tournament.deck.colors} symbols />}
          {!tournament.deckLocked && (
            <button type="button" onClick={onChooseDeck}>
              {t(tournament.deck ? 'app.decks.change' : 'app.decks.choose')}
            </button>
          )}
        </span>
        <Button asChild className="app-button app-button--primary">
          <PublicTournamentLink to={`/t/${tournament.publicSlug}`}>
            {t('app.playerDashboard.openTournament')}
            <ArrowRight aria-hidden="true" />
          </PublicTournamentLink>
        </Button>
      </div>
    </section>
  );
}
