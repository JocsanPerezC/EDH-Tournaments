import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Copy } from 'lucide-react';
import { copyWithToast } from '@/components/ui/clipboard';
import { loadTournamentJoinCode } from '@/data/playerRepository';
import { supabaseConfigured } from '@/lib/supabase/client';

/** Código de inscripción para copiar. Solo lo recibe quien organiza el torneo. */
export function JoinCode({ tournamentId }: { tournamentId: string }) {
  const { t } = useTranslation();
  const [code, setCode] = useState<string>();
  useEffect(() => {
    let live = true;
    // Sin código a la vista queda el botón de invitaciones, que explica el fallo.
    if (supabaseConfigured)
      void loadTournamentJoinCode(tournamentId)
        .then((next) => live && setCode(next))
        .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [tournamentId]);
  if (!code) return null;
  return (
    <button
      type="button"
      className="join-code"
      onClick={() =>
        void copyWithToast(code, t('app.joinLink.codeCopied'), t('app.joinLink.copyFailed'))
      }
    >
      <span className="sr-only">{t('app.joinLink.copyCode')}: </span>
      <strong>{code}</strong>
      <Copy size={16} aria-hidden="true" />
    </button>
  );
}

/** Cuántos cupos van ocupados antes de empezar. */
export function SeatsBar({ joined, max }: { joined: number; max: number }) {
  const { t } = useTranslation();
  const label = t('app.events.seats', { count: joined, max });
  return (
    <div className="seats-bar">
      <progress max={max} value={joined} aria-label={label} />
      <span aria-hidden="true">{label}</span>
    </div>
  );
}
