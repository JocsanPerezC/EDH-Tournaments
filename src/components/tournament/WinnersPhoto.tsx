import { useTranslation } from 'react-i18next';
import { winnersImage, type Tournament } from '@/domain/types';

/** Foto de los ganadores, sobre el podio. Sin foto, o si el torneo sigue en juego, no aparece. */
export function WinnersPhoto({ tournament }: { tournament: Tournament }) {
  const { t } = useTranslation();
  const image = winnersImage(tournament);
  if (!image) return null;
  return (
    <a className="winners-photo" href={image} target="_blank" rel="noreferrer">
      <img src={image} alt={t('app.tournament.winnersPhotoAlt', { name: tournament.name })} />
    </a>
  );
}
