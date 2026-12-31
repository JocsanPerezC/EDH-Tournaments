import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { showToast } from '@/components/ui/toast';
import {
  answerVenueRequest,
  loadSharedVenues,
  loadVenuePermissions,
  removeVenuePermission,
} from '@/data/venuePermissionRepository';
import type { SharedVenue, VenuePermission } from '@/domain/venues';
import { refreshPendingRequests } from '@/state/pendingRequests';

/**
 * Compartir sedes, en «Mis sedes»: quién pide o tiene permiso en las propias y cómo van las
 * ajenas. `onChange` avisa que cambió lo que se puede usar.
 */
export function useVenueSharing(onChange: () => void) {
  const { t } = useTranslation();
  const [shared, setShared] = useState<SharedVenue[]>([]);
  const [permissions, setPermissions] = useState<VenuePermission[]>();
  const [busy, setBusy] = useState(false);

  // Es un dato extra: si falla, las sedes se muestran sin él.
  const load = useCallback(async () => {
    const [venues, people] = await Promise.all([
      loadSharedVenues().catch(() => undefined),
      loadVenuePermissions().catch(() => undefined),
    ]);
    return () => {
      if (venues) setShared(venues);
      if (people) setPermissions(people);
    };
  }, []);
  useEffect(() => {
    let live = true;
    void load().then((show) => live && show());
    return () => {
      live = false;
    };
  }, [load]);
  const reload = async () => (await load())();

  /** Hace el cambio, avisa y vuelve a cargar. `change` devuelve el aviso. */
  async function run(change: () => Promise<string>) {
    setBusy(true);
    try {
      showToast(await change());
      await reload();
      void refreshPendingRequests();
      onChange();
    } catch {
      showToast(t('app.venues.sharing.failed'), true);
    } finally {
      setBusy(false);
    }
  }

  const count: Record<string, number> = {};
  for (const { venueId, status } of permissions ?? [])
    if (status === 'accepted') count[venueId] = (count[venueId] ?? 0) + 1;

  return {
    busy,
    shared,
    reload,
    requests: (permissions ?? []).filter(({ status }) => status === 'pending'),
    accepted: (permissions ?? []).filter(({ status }) => status === 'accepted'),
    /** Con cuántos se comparte cada sede; falta si la base aún no lo permite. */
    count: permissions && count,
    answer: ({ id, name, venueName: venue }: VenuePermission, accept: boolean) =>
      run(async () => {
        const done = await answerVenueRequest(id, accept);
        const key = !done ? 'answered' : accept ? 'accepted' : 'rejected';
        return t('app.venues.sharing.' + key, { name, venue });
      }),
    /** Le quita el permiso a otra cuenta. */
    revoke: ({ id, name, venueName: venue }: VenuePermission) =>
      run(async () => {
        await removeVenuePermission(id);
        return t('app.venues.sharing.removed', { name, venue });
      }),
    /** Deja una sede ajena o cancela su solicitud. */
    leave: ({ permissionId, name, status }: SharedVenue) =>
      run(async () => {
        await removeVenuePermission(permissionId);
        return t('app.venues.sharing.' + (status === 'pending' ? 'canceled' : 'left'), { name });
      }),
  };
}

export type VenueSharing = ReturnType<typeof useVenueSharing>;
