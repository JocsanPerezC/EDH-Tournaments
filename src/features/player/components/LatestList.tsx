import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight, CalendarDays, Clock, Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CardArt } from '@/components/decks/CardArt';
import { ListSkeleton } from '@/components/feedback/Skeleton';
import { PublicTournamentLink } from '@/components/tournament/PublicTournamentLink';
import { useNextDate } from '@/components/venues/useNextDate';
import type { PlayerTournament, PlayerTournamentResult } from '@/data/playerRepository';
import { foreignCountry } from '@/domain/countries';
import type { EventSeries } from '@/domain/events';
import { venueArea, type Venue } from '@/domain/venues';

/** Lo que se pide aparte de los torneos; cada parte falta si no se pudo cargar. */
export type LatestActivity = {
  /** Sedes que sigue, primero la última. Vacía: todavía no sigue ninguna. */
  venues?: Venue[];
  event?: EventSeries;
};

/** Una fila: qué es, su nombre y un dato. */
function Row({ mark, kind, name, detail }: Record<'mark' | 'kind' | 'name' | 'detail', ReactNode>) {
  return (
    <>
      {mark}
      <span className="latest-row__text">
        <small>{kind}</small>
        <strong>{name}</strong>
        {detail && <span>{detail}</span>}
      </span>
      <ArrowRight size={18} aria-hidden="true" />
    </>
  );
}

/** «Lo último» del jugador: la sede que siguió, el evento en que participó y el torneo que jugó. */
export function LatestList({
  activity,
  tournament,
  result,
}: {
  /** Sin valor mientras carga. */
  activity?: LatestActivity;
  tournament?: PlayerTournament;
  result?: PlayerTournamentResult;
}) {
  const { t, i18n } = useTranslation();
  const nextDate = useNextDate();
  const venue = activity?.venues?.[0];
  const event = activity?.event;
  const next = event && nextDate([event]);
  const icon = (Icon: typeof Store) => (
    <span className="latest-row__mark" aria-hidden="true">
      <Icon size={22} />
    </span>
  );
  const empty = activity && !activity.venues && !event && !tournament;

  return (
    <section className="dashboard-history" aria-labelledby="latest-title">
      <header>
        <span>
          <Clock aria-hidden="true" />
        </span>
        <h2 id="latest-title">{t('app.playerDashboard.latest.title')}</h2>
        {tournament && (
          <Link to="/perfil?view=history" className="dashboard-history__all">
            {t('app.playerDashboard.viewHistory')}
          </Link>
        )}
      </header>
      {!activity ? (
        <ListSkeleton />
      ) : empty ? (
        <p className="dashboard-history__empty">{t('app.playerDashboard.emptyHistory')}</p>
      ) : (
        <ul className="dashboard-history__list latest-list">
          {venue ? (
            <li>
              <Link className="latest-row" to={'/s/' + venue.id}>
                <Row
                  mark={icon(Store)}
                  kind={t('app.playerDashboard.latest.venue')}
                  name={venue.name}
                  detail={venueArea(venue, foreignCountry(venue, i18n.language))}
                />
              </Link>
            </li>
          ) : (
            activity.venues && (
              <li>
                <Link className="latest-row" to="/eventos?tab=venues">
                  <Row
                    mark={icon(Store)}
                    kind={t('app.playerDashboard.latest.noVenue')}
                    name={t('app.playerDashboard.latest.findVenue')}
                    detail={t('app.playerDashboard.latest.findVenueHelp')}
                  />
                </Link>
              </li>
            )
          )}
          {event && (
            <li>
              <Link className="latest-row" to={'/e/' + event.id}>
                <Row
                  mark={icon(CalendarDays)}
                  kind={t('app.playerDashboard.latest.event')}
                  name={event.name}
                  detail={
                    next
                      ? t('app.playerDashboard.latest.nextDate', { date: next })
                      : t('app.playerDashboard.latest.noDates')
                  }
                />
              </Link>
            </li>
          )}
          {tournament && (
            <li>
              <PublicTournamentLink className="latest-row" to={`/t/${tournament.publicSlug}`}>
                <Row
                  mark={<CardArt image={tournament.deck?.commanderImage} />}
                  kind={t('app.playerDashboard.latest.tournament')}
                  name={tournament.name}
                  detail={
                    result?.position
                      ? t('app.playerDashboard.finalStanding', {
                          place: t('app.playerDashboard.place', { rank: result.position }),
                          count: result.playerCount,
                          points: result.points,
                        })
                      : tournament.format
                  }
                />
              </PublicTournamentLink>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}
