import { LoaderCircle, Play, Shuffle, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import type { Tournament } from '@/domain/types';
import i18n from '@/i18n';

/**
 * Lo que sigue en el torneo: generar, iniciar o terminar la ronda. Es un solo botón, siempre en el
 * mismo lugar. Si se está viendo una ronda anterior, dice el número de la que cambia.
 */
export function RoundAction({
  openRound,
  viewingOther,
  generating,
  busy,
  onGenerate,
  onStart,
  onComplete,
}: {
  /** Ronda en espera o en juego; sin ella, toca generar la siguiente. */
  openRound?: Tournament['rounds'][number];
  viewingOther: boolean;
  generating: boolean;
  busy: boolean;
  onGenerate: () => void;
  onStart: () => void;
  onComplete: () => void;
}) {
  const draft = openRound?.status === 'borrador';
  // En rojo: ocupa el lugar donde estaba «Iniciar ronda» y no debe tocarse sin querer.
  const ending = openRound?.status === 'activa';
  const suffix = viewingOther ? 'Number' : '';
  return (
    <Button
      className={`${ending ? 'app-button app-button--danger' : primary} rounds-deck__action`}
      disabled={busy}
      aria-busy={generating}
      aria-label={generating ? i18n.t('app.tournament.generatingRound') : undefined}
      onClick={!openRound ? onGenerate : draft ? onStart : onComplete}
    >
      {generating ? (
        <LoaderCircle size={16} className="action-feedback-button__loader" aria-hidden />
      ) : !openRound ? (
        <>
          <Shuffle size={16} aria-hidden />
          {i18n.t('app.tournament.generateRound')}
        </>
      ) : (
        <>
          {draft ? (
            <Play size={16} fill="currentColor" aria-hidden />
          ) : (
            <Square size={15} fill="currentColor" aria-hidden />
          )}
          {i18n.t(`app.tournament.${draft ? 'startRound' : 'endRound'}${suffix}`, {
            number: openRound.number,
          })}
        </>
      )}
    </Button>
  );
}
