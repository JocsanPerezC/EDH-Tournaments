import { useTranslation } from 'react-i18next';
import { BadgeCheck, Table, Trophy, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { primary } from '@/components/ui/classes';
import { Modal } from '@/components/ui/modal';

/** Resumen de cómo se organiza un torneo. Se abre desde el menú de la cuenta. */
export function TournamentGuide({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Modal
      title={t('app.tournamentGuide.title')}
      description={t('app.tournamentGuide.description')}
      dialogClassName="tournament-guide-dialog"
      onClose={onClose}
    >
      <ul className="tournament-guide__list">
        <li className="tournament-guide__item">
          <span className="tournament-guide__icon">
            <Users size={18} aria-hidden />
          </span>
          <div>
            <h3>{t('app.tournamentGuide.manualPlayers.title')}</h3>
            <p>{t('app.tournamentGuide.manualPlayers.description')}</p>
          </div>
        </li>
        <li className="tournament-guide__item">
          <span className="tournament-guide__icon">
            <BadgeCheck size={18} aria-hidden />
          </span>
          <div>
            <h3>{t('app.tournamentGuide.accountPlayers.title')}</h3>
            <p>{t('app.tournamentGuide.accountPlayers.description')}</p>
          </div>
        </li>
        <li className="tournament-guide__item">
          <span className="tournament-guide__icon">
            <Table size={18} aria-hidden />
          </span>
          <div>
            <h3>{t('app.tournamentGuide.rounds.title')}</h3>
            <p>{t('app.tournamentGuide.rounds.description')}</p>
          </div>
        </li>
        <li className="tournament-guide__item">
          <span className="tournament-guide__icon">
            <Trophy size={18} aria-hidden />
          </span>
          <div>
            <h3>{t('app.tournamentGuide.standings.title')}</h3>
            <p>{t('app.tournamentGuide.standings.description')}</p>
          </div>
        </li>
      </ul>
      <div className="mt-5 flex justify-end">
        <Button type="button" className={primary} onClick={onClose}>
          {t('app.tournamentGuide.close')}
        </Button>
      </div>
    </Modal>
  );
}
