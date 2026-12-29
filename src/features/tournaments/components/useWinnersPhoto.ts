import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { showToast } from '@/components/ui/toast';
import { winnersImageReady } from '@/data/tournamentRepository';
import { hasWinners, type Tournament } from '@/domain/types';
import { useImageChoice } from '@/lib/useImageChoice';
import { useTournaments } from '@/state/TournamentContext';

/** Elegir, cambiar y quitar la foto de los ganadores, al terminar todas las rondas. */
export function useWinnersPhoto(tournament: Tournament) {
  const { t } = useTranslation();
  const { setWinnersImage } = useTournaments();
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const { reading, choose } = useImageChoice(
    (image) => void save(image),
    () => showToast(t('app.common.imageInvalid'), true),
  );
  const finished = hasWinners(tournament);
  const hasPhoto = finished && Boolean(tournament.winnersImageUrl);

  // Mientras falte la migración de la foto, no se ofrece.
  useEffect(() => {
    if (!finished) return;
    let current = true;
    winnersImageReady().then(
      (value) => current && setReady(value),
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [finished]);

  async function save(image: Blob | null) {
    setSaving(true);
    try {
      await setWinnersImage(tournament.id, image);
      showToast(t(image ? 'app.tournament.imageSaved' : 'app.tournament.imageRemoved'));
    } catch {
      showToast(t('app.tournament.imageFailed'), true);
    } finally {
      setSaving(false);
    }
  }

  return {
    hasPhoto,
    canAdd: finished && ready && !hasPhoto,
    busy: saving || reading,
    choose,
    remove: () => void save(null),
  };
}
