import { useState } from 'react';
import { Flag } from 'lucide-react';
import { ConfirmModal } from '@/components/feedback/ConfirmModal';
import { Button } from '@/components/ui/button';
import { showToast } from '@/components/ui/toast';
import { canFinishTournament } from '@/domain/nextStep';
import type { Tournament } from '@/domain/types';
import { useTournaments } from '@/state/TournamentContext';
import i18n from '@/i18n';

/** «Finalizar torneo», con su confirmación: el mismo botón en Clasificación y en Ajustes. */
export function FinishTournament({
  tournament,
  describedBy,
}: {
  tournament: Tournament;
  /** El texto que explica por qué todavía no se puede. */
  describedBy?: string;
}) {
  const { updateTournament } = useTournaments();
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <Button
        disabled={!canFinishTournament(tournament)}
        variant="outline"
        className="app-button app-button--danger"
        aria-describedby={describedBy}
        onClick={() => setConfirming(true)}
      >
        <Flag size={16} aria-hidden />
        {i18n.t('app.tournament.finishTournament')}
      </Button>
      {confirming && (
        <ConfirmModal
          title={i18n.t('app.tournament.finishTournament')}
          description={i18n.t(
            tournament.freeTables ? 'app.freeTables.finishHelp' : 'app.tournament.finishHelp',
          )}
          confirmLabel={i18n.t('app.tournament.finishTournament')}
          destructive
          onClose={() => setConfirming(false)}
          onConfirm={() => {
            updateTournament(tournament.id, { status: 'finalizado' });
            showToast(i18n.t('app.tournament.tournamentFinished'));
            setConfirming(false);
          }}
        />
      )}
    </>
  );
}
