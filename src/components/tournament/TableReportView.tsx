import { Check, Pencil, Smartphone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { PodBoard } from '@/components/tournament/PodBoard';
import { reportedPod, type TableReport } from '@/domain/tableReport';
import { formatDuration, podDuration } from '@/domain/timing';
import type { Player, Pod } from '@/domain/types';

const MINUTE = 60_000;

/** «ahora», «hace 2 minutos» o «hace 1 hora». */
function timeAgo(language: string, date: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(date)) / MINUTE));
  const format = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
  if (!minutes) return format.format(0, 'second');
  return minutes < 60
    ? format.format(-minutes, 'minute')
    : format.format(-Math.floor(minutes / 60), 'hour');
}

/** Lo que envió la mesa, listo para confirmarlo de un toque o corregirlo antes de guardar. */
export function TableReportView({
  report,
  pod,
  names,
  players,
  roundStartedAt,
  tracksKills,
  tracksFirstBlood,
  showWinMethod,
  onConfirm,
  onEdit,
}: {
  report: TableReport;
  pod: Pod;
  names: Record<string, string>;
  players?: Record<string, Player>;
  roundStartedAt?: string;
  tracksKills: boolean;
  tracksFirstBlood: boolean;
  showWinMethod: boolean;
  onConfirm: () => void;
  onEdit: () => void;
}) {
  const { t, i18n } = useTranslation();
  const next = reportedPod(pod, report);
  const duration = podDuration({ startedAt: roundStartedAt }, next);
  const winners = report.results.filter((result) => result.outcome === 'win' && !result.points);
  const pointsMissing = winners.length > 0 && report.results.some((result) => result.points > 0);
  return (
    <>
      <p className="pod-report__by">
        <strong>{report.reporter ?? t('app.tournament.tableReport.someone')}</strong>{' '}
        {t(`app.tournament.tableReport.${report.corrected ? 'corrected' : 'sent'}`, {
          time: timeAgo(i18n.language, report.reportedAt),
        })}
        {duration !== undefined &&
          ` · ${t('app.tournament.tableReport.lasted', { time: formatDuration(duration) })}`}
      </p>
      <PodBoard
        pod={next}
        names={names}
        players={players}
        tracksKills={tracksKills}
        tracksFirstBlood={tracksFirstBlood}
        showWinMethod={showWinMethod}
      />
      {pointsMissing && (
        <p className="pod-form__note">
          {t('app.tournament.winWithoutPoints', {
            names: winners.map((result) => names[result.playerId]).join(', '),
          })}
        </p>
      )}
      <div className="pod-report__footer">
        <Button
          type="button"
          variant="outline"
          className="app-button app-button--secondary app-button--icon"
          aria-label={t('app.tournament.editPod')}
          title={t('app.tournament.editPod')}
          onClick={onEdit}
        >
          <Pencil size={18} aria-hidden />
        </Button>
        <Button type="button" className={primary} onClick={onConfirm}>
          <Check size={16} aria-hidden />
          {t('app.tournament.tableReport.confirm')}
        </Button>
      </div>
    </>
  );
}

/** Aviso corto cuando lo enviado no puede reemplazar solo lo que hay en la mesa. */
export function TableReportNote({ saved, onOpen }: { saved: boolean; onOpen: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="pod-report__note" role="status">
      <Smartphone size={16} aria-hidden />
      <span>{t(`app.tournament.tableReport.${saved ? 'different' : 'arrived'}`)}</span>
      <Button
        type="button"
        variant="outline"
        className="app-button app-button--secondary"
        onClick={onOpen}
      >
        {t('app.tournament.tableReport.open')}
      </Button>
    </div>
  );
}
