import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarDays, Compass, MapPinned, Plus } from 'lucide-react';
import { BackLink, CloseTabButton } from '@/components/layout/BackLink';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { VenueDirectory } from '@/components/venues/VenueDirectory';
import { useVenueFollows } from '@/components/venues/useVenueFollows';
import { listPublicVenues } from '@/data/venueRepository';
import { listPublicTournaments } from '@/data/publicTournamentRepository';
import type { PublicTournament } from '@/domain/publicTournaments';
import type { Venue } from '@/domain/venues';
import { useAuth } from '@/state/AuthContext';
import { useTournaments } from '@/state/TournamentContext';
import { Layout } from '@/components/layout/Layout';
import { PageLine } from '@/components/layout/PageLine';
import { TicketGridSkeleton } from '@/components/feedback/Skeleton';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { canCloseTab } from '@/lib/appTab';
import { showToast } from '@/components/ui/toast';
import {
  cancelEventDate,
  deleteEvent,
  getEvent,
  listEvents,
  saveEvent,
  setEventImage,
} from '@/data/eventRepository';
import type { EventDetail, EventDraft, EventSeries } from '@/domain/events';
import { EventExplorer } from '@/features/events/components/EventExplorer';
import type { ImageChange } from '@/components/ui/ImageField';
import { EventForm } from '@/features/events/components/EventForm';
import { EventBoard } from '@/features/events/components/EventBoard';
import { EventCards } from '@/features/events/components/EventCards';
import { EventDesk } from '@/features/events/components/EventDesk';
import { eventRedirect, eventSection, type EventSection } from '@/features/events/eventSections';

function errorKey(error: unknown, fallback: string) {
  if (error && typeof error === 'object') {
    if ('message' in error && error.message === 'event_limit') return 'app.events.limit';
    if ('message' in error && error.message === 'event_venue') return 'app.venues.invalid';
    if ('message' in error && String(error.message).includes('events_hidden_check'))
      return 'app.events.hiddenByAdmin';
    if ('code' in error && error.code === 'PGRST202') return 'app.events.unavailable';
  }
  return fallback;
}

export function EventsRoute() {
  const { configured, user, isAdmin, isPlayer, loading, role } = useAuth();
  const { id, section } = useParams();
  const [params] = useSearchParams();
  if (loading) return <Loading />;
  if (configured && !user) return <Navigate to="/login" replace />;
  if (isAdmin || (configured && !isPlayer && role !== 'organizer'))
    return <Navigate to="/dashboard" replace />;
  if (isPlayer && id) return <Navigate to={id === 'nuevo' ? '/eventos' : '/e/' + id} replace />;
  const redirect = id && eventRedirect(id, section, params.get('tab'));
  if (redirect) return <Navigate to={redirect} replace />;
  return (
    <EventsPage
      key={(user?.id ?? 'demo') + id}
      id={id}
      section={eventSection(section)}
      mode={isPlayer ? 'explore' : 'manage'}
    />
  );
}

export function PublicEventRoute() {
  const { id } = useParams();
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  return <EventsPage key={(user?.id ?? 'guest') + id} id={id} mode="public" />;
}

function Loading() {
  const { t } = useTranslation();
  return <TicketGridSkeleton count={2} label={t('app.common.loading')} />;
}

type Mode = 'public' | 'explore' | 'manage';
function EventsPage({ id, section, mode }: { id?: string; section?: EventSection; mode: Mode }) {
  const { t } = useTranslation();
  const { configured, isPlayer, user } = useAuth();
  const { tournaments, refreshTournaments, ready } = useTournaments();
  const synced = useRef(false);
  const navigate = useNavigate();
  const creating = mode === 'manage' && id === 'nuevo';
  const settings = '/eventos/' + id + '/configuracion';
  const [version, setVersion] = useState(0);
  const [events, setEvents] = useState<EventSeries[]>();
  const [venues, setVenues] = useState<Venue[]>();
  const [published, setPublished] = useState<PublicTournament[]>();
  const [detail, setDetail] = useState<EventDetail>();
  const [loading, setLoading] = useState(!creating);
  const [failure, setFailure] = useState('');
  const { ready: followsReady, follows } = useVenueFollows(mode === 'explore');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (creating) return;
    let live = true;
    const load = async () => {
      try {
        if (id) {
          const event = await getEvent(id, tournaments, mode === 'public');
          if (!live) return;
          if (
            !event ||
            (mode === 'manage' && !event.canManage) ||
            (mode === 'public' && !configured && event.visibility === 'private')
          ) {
            setDetail(undefined);
            setFailure('app.events.notFound');
          } else {
            // El cron puede crear la jornada después de cargar el panel del organizador.
            if (
              mode === 'manage' &&
              configured &&
              ready &&
              !synced.current &&
              event.tournaments.some((item) => !tournaments.some((local) => local.id === item.id))
            ) {
              synced.current = true;
              await refreshTournaments();
            }
            if (live) setDetail(event);
          }
        } else {
          const [items, directory, open] = await Promise.all([
            listEvents(tournaments),
            mode === 'explore' ? listPublicVenues() : undefined,
            mode === 'explore' ? listPublicTournaments(tournaments) : undefined,
          ]);
          if (live) {
            setEvents(items);
            setVenues(directory);
            setPublished(open);
          }
        }
      } catch (error) {
        if (live) setFailure(errorKey(error, 'app.events.failed'));
      } finally {
        if (live) setLoading(false);
      }
    };
    void load();
    return () => {
      live = false;
    };
  }, [id, version, tournaments, mode, creating, configured, ready, refreshTournaments]);

  async function reload() {
    setFailure('');
    setLoading(true);
    if (mode === 'manage') await refreshTournaments();
    setVersion((v) => v + 1);
  }

  async function change(draft: EventDraft, date?: string, image?: ImageChange) {
    if (busy) return;
    setBusy(true);
    try {
      if (date && id) await cancelEventDate(id, date, tournaments);
      else {
        const saved = await saveEvent(draft, tournaments);
        // El evento ya quedó guardado: si falla la imagen se avisa sin perder los cambios.
        if (image !== undefined)
          await setEventImage(saved, image).catch(() =>
            showToast(t('app.events.imageFailed'), true),
          );
        if (creating) {
          await refreshTournaments();
          navigate('/eventos/' + saved, { replace: true });
          return;
        }
        if (section === 'editar') navigate(settings, { replace: true });
      }
      await reload();
    } catch (error) {
      showToast(
        t(errorKey(error, date ? 'app.events.cancelFailed' : 'app.events.saveFailed')),
        true,
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy || !id) return;
    setBusy(true);
    try {
      await deleteEvent(id, tournaments, detail?.imagePath);
    } catch (error) {
      showToast(t(errorKey(error, 'app.events.removeFailed')), true);
      setBusy(false);
      return;
    }
    showToast(t('app.events.removed'));
    navigate('/eventos', { replace: true });
    await refreshTournaments();
  }

  const backLink =
    mode === 'manage' || isPlayer
      ? { to: '/eventos', label: t(isPlayer ? 'app.events.explore' : 'app.events.mine') }
      : detail?.canManage && (configured ? user : true)
        ? { to: '/eventos/' + id, label: t('app.events.managing') }
        : { to: user ? '/dashboard' : '/', label: t('app.shell.home') };
  // «Ver como jugador» abre la página pública en su propia pestaña, sin el menú de quien organiza.
  const preview = mode === 'public' && !isPlayer && (user || !configured) && canCloseTab();

  // Un fallo al volver a cargar no descarta lo que se está editando.
  const editing = section === 'editar' && detail && !loading;
  // Quien organiza ve el menú del evento en cuanto entra, mientras se carga.
  const inside = mode === 'manage' && id && !creating && !failure;
  // Dentro del evento propio, volver ya lo pone el menú de la app; en la demo no hay menú.
  const top = id && !preview && !(inside && configured) ? backLink : undefined;
  return (
    <Layout
      event={inside ? { id, name: detail?.name } : undefined}
      hideNavigation={Boolean(preview)}
      showHeader={!preview}
    >
      {creating || editing ? (
        <div className="events-page">
          {editing && (
            <PageLine
              title={
                <h1>
                  {t('app.shell.settings')}
                  <span className="sr-only">: {t('app.events.edit')}</span>
                </h1>
              }
            />
          )}
          <div className="events-page events-page--form">
            {creating && <h1>{t('app.eventFields.create')}</h1>}
            {!creating && <p>{t('app.events.editHelp')}</p>}
            <VenueDirectory>
              {({ venues, canPublish, update }) => (
                <EventForm
                  initial={detail}
                  canPublish={canPublish}
                  venues={venues}
                  onVenueAdded={update}
                  onCancel={() => navigate(creating ? '/eventos' : settings)}
                  busy={busy}
                  onSave={(draft, image) => change(draft, undefined, image)}
                />
              )}
            </VenueDirectory>
          </div>
        </div>
      ) : (
        <div className="events-page">
          {preview && <CloseTabButton />}
          {(!id || top || failure) && (
            <header className="events-heading">
              {id ? (
                top && <BackLink {...top} />
              ) : (
                <h1>
                  {mode === 'manage' ? <CalendarDays aria-hidden /> : <Compass aria-hidden />}
                  {t(mode === 'manage' ? 'app.events.mine' : 'app.events.explore')}
                </h1>
              )}
              {/* Todo se carga al entrar: el botón de actualizar solo sale para reintentar si algo falló. */}
              {(failure || (!id && mode === 'manage')) && (
                <div className={`events-actions${configured ? ' is-inline' : ''}`}>
                  {failure && (
                    <RefreshButton
                      refreshing={loading}
                      disabled={loading || busy}
                      onClick={() => void reload()}
                    />
                  )}
                  {!id && mode === 'manage' && (
                    <>
                      <Button
                        asChild
                        variant="outline"
                        className="app-button app-button--secondary"
                      >
                        <Link to="/sedes">
                          <MapPinned aria-hidden size={16} />
                          {t('app.venues.title')}
                        </Link>
                      </Button>
                      {/* Con sesión, en celular se crea desde la barra inferior. */}
                      <Button asChild className={configured ? `${primary} is-wide-only` : primary}>
                        <Link to="/eventos/nuevo">
                          <Plus size={18} aria-hidden />
                          {t('app.eventFields.create')}
                        </Link>
                      </Button>
                    </>
                  )}
                </div>
              )}
            </header>
          )}
          {!configured && <p className="events-note">{t('app.events.demo')}</p>}
          {failure ? (
            <p role="alert" className="app-inline-error">
              {t(failure)}
            </p>
          ) : loading || !followsReady ? (
            <Loading />
          ) : detail && mode === 'manage' ? (
            <EventDesk
              event={detail}
              section={section === 'editar' ? undefined : section}
              busy={busy}
              sidebar={configured}
              onChange={change}
              onDelete={remove}
            />
          ) : detail ? (
            <EventBoard event={detail} busy={busy} onReload={() => void reload()} />
          ) : (
            events &&
            (mode === 'explore' ? (
              <EventExplorer
                events={events}
                venues={venues}
                tournaments={published}
                follows={follows}
              />
            ) : (
              <EventCards events={events} />
            ))
          )}
        </div>
      )}
    </Layout>
  );
}
