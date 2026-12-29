import { useCallback, useEffect, useState } from 'react';
import { LayoutDashboard, Swords } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { loadLastEvent } from '@/data/eventRepository';
import {
  loadPlayerTournamentResults,
  loadPlayerTournaments,
  type PlayerTournament,
  type PlayerTournamentResult,
} from '@/data/playerRepository';
import { loadPublicTournament } from '@/data/tournamentRepository';
import { loadFollowedVenues } from '@/data/venueFollowRepository';
import { playerSpot, type PlayerSpot } from '@/domain/playerSpot';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { FocusCardSkeleton, ListSkeleton } from '@/components/feedback/Skeleton';
import { showToast } from '@/components/ui/toast';
import { listDecks, type Deck } from '@/data/deckRepository';
import { LatestList, type LatestActivity } from '@/features/player/components/LatestList';
import { TournamentDuel } from '@/features/player/components/TournamentDuel';
import { TournamentDeckChooser } from '@/features/decks/TournamentDeckChooser';

/** Inicio del jugador: lo que juega ahora y lo último que hizo. El resto está en Historial. */
export function PlayerDashboard() {
  const { t } = useTranslation();
  const [tournaments, setTournaments] = useState<PlayerTournament[]>();
  const [results, setResults] = useState<Record<string, PlayerTournamentResult>>({});
  const [spots, setSpots] = useState<Record<string, PlayerSpot | undefined>>({});
  const [activity, setActivity] = useState<LatestActivity>();
  const [failed, setFailed] = useState(false);
  const [decks, setDecks] = useState<Deck[]>();
  const [choosingDeckFor, setChoosingDeckFor] = useState<PlayerTournament>();

  const load = useCallback(() => {
    let active = true;
    void loadPlayerTournaments()
      .then((items) => {
        if (!active) return;
        setTournaments(items);
        // Ronda, mesa y posición de cada torneo en curso, desde su vista pública.
        for (const item of items.filter((tournament) => tournament.status === 'activo'))
          void loadPublicTournament(item.publicSlug)
            .then((data) => {
              if (active && data)
                setSpots((current) => ({
                  ...current,
                  [item.id]: playerSpot(data, item.participantName),
                }));
            })
            .catch(() => undefined);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    // La última sede y el último evento también: lo que falle no sale.
    void Promise.allSettled([loadFollowedVenues(), loadLastEvent()]).then(([venues, event]) => {
      if (active)
        setActivity({
          venues: venues.status === 'fulfilled' ? venues.value : undefined,
          event: event.status === 'fulfilled' ? event.value : undefined,
        });
    });
    // El puesto final de cada torneo es un extra: si falla, el historial se ve sin él.
    void loadPlayerTournamentResults()
      .then((items) => {
        if (active) setResults(Object.fromEntries(items.map((item) => [item.id, item])));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => load(), [load]);

  const activeTournaments = tournaments?.filter((tournament) => tournament.status === 'activo');
  const lastTournament = tournaments?.find((tournament) => tournament.status === 'finalizado');

  return (
    <div className="dashboard-board player-dashboard">
      <header className="dashboard-board__header">
        <div>
          <h1 className="flex items-center gap-3">
            <LayoutDashboard className="size-7 shrink-0 text-accent" aria-hidden="true" />
            {t('app.shell.home')}
          </h1>
        </div>
      </header>
      {!tournaments && !failed && (
        <>
          <FocusCardSkeleton label={t('app.common.loading')} />
          <div className="dashboard-history">
            <ListSkeleton />
          </div>
        </>
      )}
      {failed && (
        <div className="app-inline-error player-dashboard__error" role="alert">
          <span>{t('app.playerDashboard.loadFailed')}</span>
          <Button
            type="button"
            variant="outline"
            className="app-button app-button--secondary"
            onClick={() => {
              setFailed(false);
              load();
            }}
          >
            {t('app.playerDashboard.retry')}
          </Button>
        </div>
      )}
      {tournaments && activeTournaments && (
        <>
          {activeTournaments.length ? (
            activeTournaments.map((tournament) => (
              <TournamentDuel
                key={tournament.id}
                tournament={tournament}
                spot={spots[tournament.id]}
                onChooseDeck={() => {
                  setChoosingDeckFor(tournament);
                  if (!decks)
                    void listDecks()
                      .then(setDecks)
                      .catch(() => setDecks([]));
                }}
              />
            ))
          ) : (
            <section className="dashboard-join-prompt" aria-labelledby="join-prompt-title">
              <span>
                <Swords aria-hidden="true" />
              </span>
              <div>
                <h2 id="join-prompt-title">{t('app.playerDashboard.joinPrompt')}</h2>
                <p>{t('app.playerDashboard.joinPromptDescription')}</p>
              </div>
              <Button asChild className="app-button app-button--primary">
                <Link to="/unirse">{t('app.playerDashboard.join')}</Link>
              </Button>
            </section>
          )}

          <LatestList
            activity={activity}
            tournament={lastTournament}
            result={lastTournament && results[lastTournament.id]}
          />
        </>
      )}
      {choosingDeckFor && (
        <Modal
          title={t('app.decks.pickTitle')}
          description={choosingDeckFor.name}
          onClose={() => setChoosingDeckFor(undefined)}
        >
          {decks ? (
            <TournamentDeckChooser
              tournamentId={choosingDeckFor.id}
              decks={decks}
              currentDeckId={choosingDeckFor.deckId}
              dismissLabel={t('app.common.cancel')}
              onDone={(changed) => {
                setChoosingDeckFor(undefined);
                if (!changed) return;
                showToast(t('app.decks.chosen'));
                void loadPlayerTournaments().then(setTournaments);
              }}
            />
          ) : (
            <div className="app-loading-note">
              <i />
              <span>{t('app.common.loading')}</span>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
