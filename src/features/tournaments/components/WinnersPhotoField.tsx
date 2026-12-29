import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, LoaderCircle } from 'lucide-react';
import { WinnersPhoto } from '@/components/tournament/WinnersPhoto';
import { Button } from '@/components/ui/button';
import { showToast } from '@/components/ui/toast';
import { winnersImageReady } from '@/data/tournamentRepository';
import { hasWinners, type Tournament } from '@/domain/types';
import { IMAGE_TYPES, useImageChoice } from '@/lib/useImageChoice';
import { useTournaments } from '@/state/TournamentContext';

/**
 * Foto de los ganadores, al terminar todas las rondas. Sin foto es solo un ícono, junto a «Compartir»; con
 * ella, la foto y cómo cambiarla o quitarla.
 */
export function WinnersPhotoField({ tournament }: { tournament: Tournament }) {
  const { t } = useTranslation();
  const { setWinnersImage } = useTournaments();
  const helpId = useId();
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const { reading, choose } = useImageChoice(
    (image) => void save(image),
    () => showToast(t('app.common.imageInvalid'), true),
  );
  const finished = hasWinners(tournament);
  const photo = tournament.winnersImageUrl;
  const busy = saving || reading;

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

  if (!finished || !(ready || photo)) return null;
  const input = (
    <input
      type="file"
      accept={IMAGE_TYPES}
      disabled={busy}
      aria-describedby={helpId}
      onChange={choose}
    />
  );
  if (!photo)
    return (
      <>
        <label
          className="winners-photo-pick app-button app-button--secondary app-button--icon"
          title={t('app.tournament.winnersPhotoAdd')}
        >
          {busy ? (
            <LoaderCircle aria-hidden size={18} className="action-feedback-button__loader" />
          ) : (
            <Camera aria-hidden size={18} />
          )}
          <span className="sr-only">{t('app.tournament.winnersPhotoAdd')}</span>
          {input}
        </label>
        <span id={helpId} hidden>
          {t('app.tournament.winnersPhotoHelp')}
        </span>
      </>
    );
  return (
    <div className="winners-photo-field" role="group" aria-label={t('app.tournament.winnersPhoto')}>
      <WinnersPhoto tournament={tournament} />
      <div className="winners-photo-field__actions">
        <span id={helpId}>{t('app.tournament.winnersPhotoHelp')}</span>
        <div>
          <label className="winners-photo-pick app-button app-button--quiet">
            {t(busy ? 'app.common.loading' : 'app.tournament.winnersPhotoChange')}
            {input}
          </label>
          <Button
            type="button"
            variant="ghost"
            disabled={busy}
            className="app-button app-button--quiet"
            onClick={() => void save(null)}
          >
            {t('app.tournament.winnersPhotoRemove')}
          </Button>
        </div>
      </div>
    </div>
  );
}
