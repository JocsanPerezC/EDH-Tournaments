import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { VenueDialog } from '@/components/venues/VenueDialog';
import { VenueDirectory } from '@/components/venues/VenueDirectory';
import type { Venue } from '@/domain/venues';

export function TournamentVenueField({
  initial,
  disabled,
}: {
  initial?: string | null;
  disabled?: boolean;
}) {
  return (
    <VenueDirectory>
      {({ venues, canPublish, update }) =>
        venues &&
        canPublish && (
          <VenueSelect venues={venues} initial={initial} disabled={disabled} add={update} />
        )
      }
    </VenueDirectory>
  );
}

export function VenueSelect({
  venues,
  initial,
  disabled,
  add,
}: {
  venues: Venue[];
  initial?: string | null;
  disabled?: boolean;
  add?: (venue: Venue) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [selectedId, setSelectedId] = useState(initial ?? '');
  const [creating, setCreating] = useState(false);
  const selected = venues.find((v) => v.id === selectedId);
  return (
    <div className="venue-field tournament-venue">
      <label htmlFor={id}>{t('app.venues.optional')}</label>
      <div className="events-actions">
        <select
          className="app-field"
          id={id}
          name="venueId"
          disabled={disabled}
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          aria-describedby={selected ? id + '-hint' : undefined}
        >
          <option value="">{t('app.venues.none')}</option>
          {venues.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name} · {v.district || v.canton}
              {v.address ? ' · ' + v.address : ''}
            </option>
          ))}
        </select>
        {add && (
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            className="app-button app-button--secondary"
            onClick={() => setCreating(true)}
          >
            <Plus size={16} aria-hidden />
            {t('app.venues.add')}
          </Button>
        )}
      </div>
      {selected && (
        <p className="venue-hint" id={id + '-hint'}>
          {t(selected.isPublic ? 'app.venues.linkedPublic' : 'app.venues.linkedPrivate')}
        </p>
      )}
      {creating && add && (
        <VenueDialog
          venues={venues}
          canPublish
          onClose={() => setCreating(false)}
          onSaved={(v) => {
            add(v);
            setSelectedId(v.id);
            setCreating(false);
          }}
        />
      )}
    </div>
  );
}
