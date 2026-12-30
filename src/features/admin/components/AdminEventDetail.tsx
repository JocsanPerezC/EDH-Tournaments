import { Link } from 'react-router-dom';
import { Pencil } from 'lucide-react';
import { TournamentRuleTags } from '@/components/tournament/TournamentRuleTags';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import type { AdminEvent, AdminProfile, AdminTournament } from '@/data/adminRepository';
import { displayDate } from '@/features/admin/adminFormat';
import i18n from '@/i18n';

/** «Cada semana · viernes · 19:00 (America/Costa Rica)». */
function schedule(event: AdminEvent) {
  const days = [...event.weekdays]
    .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
    .map((day) =>
      new Date(Date.UTC(2023, 0, day + 1)).toLocaleDateString(i18n.language, {
        weekday: 'long',
        timeZone: 'UTC',
      }),
    );
  return [
    i18n.t(`app.eventFields.${event.frequency}`),
    days.join(', '),
    `${event.startTime} (${event.timeZone.replaceAll('_', ' ')})`,
  ]
    .filter(Boolean)
    .join(' · ');
}

// Las fechas del evento no tienen hora: al mediodía, ninguna zona las cambia de día.
const day = (date: string) => displayDate(`${date}T12:00:00`);

/** Ficha de cualquier evento, también de los privados, que la página pública no muestra. */
export function AdminEventDetail({
  event,
  owner,
  place,
  tournaments,
  canEdit,
  onEdit,
  onClose,
}: {
  event: AdminEvent;
  owner?: AdminProfile;
  place: string;
  tournaments: AdminTournament[];
  canEdit: boolean;
  onEdit: () => void;
  onClose: () => void;
}) {
  const recorded = [
    i18n.t('app.common.points'),
    event.tracksKills && i18n.t('app.common.kills'),
    event.tracksFirstBlood && i18n.t('app.common.firstBlood'),
    event.tracksWinMethod && i18n.t('app.winMethods.title'),
  ].filter(Boolean);
  const facts: [string, string][] = [
    [
      i18n.t('app.admin.tournaments.organizer'),
      owner?.displayName ?? i18n.t('app.admin.organizerRemoved'),
    ],
    [i18n.t('app.admin.venues.venue'), place || '—'],
    [i18n.t('app.common.status'), i18n.t(`app.events.${event.status}`)],
    [
      i18n.t('app.admin.tournaments.visibility'),
      i18n.t(event.hidden ? 'app.admin.hiddenItems' : `app.eventFields.${event.visibility}`),
    ],
    [i18n.t('app.eventFields.schedule'), schedule(event)],
    [i18n.t('app.eventFields.startsOn'), day(event.startsOn)],
    [
      i18n.t('app.eventFields.duration'),
      event.endsOn
        ? `${i18n.t('app.eventFields.until.date')}: ${day(event.endsOn)}`
        : event.target !== null
          ? `${i18n.t('app.eventFields.target')}: ${event.target}`
          : i18n.t('app.eventFields.until.forever'),
    ],
    [i18n.t('app.admin.events.price'), event.price || '—'],
    [i18n.t('app.createTournament.format'), event.format],
    [i18n.t('app.createTournament.rounds'), String(event.plannedRounds)],
    [i18n.t('app.createTournament.maxPlayersShort'), String(event.maxPlayers)],
    [i18n.t('app.admin.events.recorded'), recorded.join(', ')],
  ];
  return (
    <Modal title={event.name} onClose={onClose} dialogClassName="venue-dialog">
      {event.information && <p className="whitespace-pre-line text-sm">{event.information}</p>}
      <TournamentRuleTags tournament={event} />
      <dl className="admin-detail__facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {tournaments.length > 0 && (
        <section className="mt-5">
          <h3 className="text-sm font-bold">{i18n.t('app.admin.tabs.tournaments')}</h3>
          <ul className="mt-2 grid max-h-48 gap-2 overflow-y-auto text-sm">
            {tournaments.map((tournament) => (
              <li key={tournament.id} className="grid gap-0.5">
                <Link className="admin-link" to={`/tournaments/${tournament.id}`}>
                  {tournament.name}
                </Link>
                <span className="admin-table__secondary">
                  {i18n.t('app.createTournament.rounds')}: {tournament.roundCount} ·{' '}
                  {i18n.t('app.tournament.players')}: {tournament.playerCount}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {canEdit && (
        <div className="mt-5 flex justify-end">
          <Button
            type="button"
            variant="outline"
            className="app-button app-button--secondary app-button--icon"
            aria-label={i18n.t('app.admin.events.edit')}
            title={i18n.t('app.admin.events.edit')}
            onClick={onEdit}
          >
            <Pencil size={18} aria-hidden />
          </Button>
        </div>
      )}
    </Modal>
  );
}
