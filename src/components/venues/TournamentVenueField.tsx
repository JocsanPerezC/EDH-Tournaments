import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/Select';
import { VenueDialog } from '@/components/venues/VenueDialog';
import { VenueDirectory } from '@/components/venues/VenueDirectory';
import { venueOption } from '@/components/venues/venueOption';
import type { Venue } from '@/domain/venues';

export function TournamentVenueField({
  initial,
  disabled,
  ownerId,
}: {
  initial?: string | null;
  disabled?: boolean;
  /** Quien organiza, si edita la administración: elige entre sus sedes, sin crearle otras. */
  ownerId?: string;
}) {
  const { t } = useTranslation();
  return (
    <VenueDirectory ownerId={ownerId}>
      {({ venues, canPublish, update }) =>
        venues &&
        canPublish &&
        (ownerId && !venues.length ? (
          <p className="venue-hint">{t('app.venues.ownerHasNone')}</p>
        ) : (
          <VenueSelect
            venues={venues}
            initial={initial}
            disabled={disabled}
            add={ownerId ? undefined : update}
          />
        ))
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
      <div className="field-with-action">
        <Select
          id={id}
          name="venueId"
          label={t('app.venues.optional')}
          options={[{ value: '', label: t('app.venues.none') }, ...venues.map(venueOption)]}
          value={selected ? selectedId : ''}
          onChange={setSelectedId}
          disabled={disabled}
          aria-describedby={selected ? id + '-hint' : undefined}
        />
        {add && (
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            className="app-button app-button--secondary app-button--icon"
            aria-label={t('app.venues.add')}
            title={t('app.venues.add')}
            onClick={() => setCreating(true)}
          >
            <Plus size={18} aria-hidden />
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
