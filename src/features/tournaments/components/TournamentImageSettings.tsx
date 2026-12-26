import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ImageField, type ImageChange } from '@/components/ui/ImageField';
import { showToast } from '@/components/ui/toast';
import type { Tournament } from '@/domain/types';
import { useTournaments } from '@/state/TournamentContext';

/**
 * Foto del torneo. Se guarda al elegirla, aparte de «Guardar cambios», para poder cambiarla
 * también cuando el torneo ya terminó.
 */
export function TournamentImageSettings({ tournament }: { tournament: Tournament }) {
  const { t } = useTranslation();
  const { setTournamentImage } = useTournaments();
  const [busy, setBusy] = useState(false);

  async function change(image: ImageChange) {
    if (image === undefined) return;
    setBusy(true);
    try {
      await setTournamentImage(tournament.id, image);
      showToast(t(image ? 'app.tournament.imageSaved' : 'app.tournament.imageRemoved'));
    } catch {
      showToast(t('app.tournament.imageFailed'), true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="settings-desk__image">
      <ImageField
        label={t('app.tournament.image')}
        help={tournament.eventId ? t('app.tournament.imageEventHelp') : undefined}
        saved={tournament.imageUrl}
        value={undefined}
        busy={busy}
        onChange={(image) => void change(image)}
      />
    </section>
  );
}
