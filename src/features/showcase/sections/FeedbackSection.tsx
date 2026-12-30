import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell, CircleAlert, Layers3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { showToast } from '@/components/ui/toast';
import { Notice } from '@/components/feedback/Notice';
import { ConfirmModal } from '@/components/feedback/ConfirmModal';
import { ShuffleLoader } from '@/components/feedback/ShuffleLoader';
import {
  FocusCardSkeleton,
  ListSkeleton,
  PlayerRecordSkeleton,
  StatisticsSkeleton,
  TicketGridSkeleton,
} from '@/components/feedback/Skeleton';
import { AccountPrompt } from '@/features/trial/components/AccountPrompt';
import { EmptyMark } from '@/components/tournament/BattleGlyphs';
import { ShowcaseSection, Variant } from '@/features/showcase/ShowcaseSection';

export function FeedbackSection() {
  const { t } = useTranslation();
  const [notice, setNotice] = useState<{ message: string; error: boolean }>();
  const [modal, setModal] = useState<'modal' | 'confirm' | 'destructive'>();
  return (
    <ShowcaseSection
      id="feedback"
      titleKey="app.showcase.feedback"
      sources={[
        'Notice · src/components/feedback/Notice.tsx',
        'ConfirmModal · src/components/feedback/ConfirmModal.tsx',
        'Modal · src/components/ui/modal.tsx',
        'showToast · src/components/ui/toast.ts',
        'EmptyMark · src/components/tournament/BattleGlyphs.tsx',
        'AccountPrompt · src/features/trial/components/AccountPrompt.tsx',
        'Skeleton · src/components/feedback/Skeleton.tsx',
        'RouteLoading · src/components/feedback/RouteLoading.tsx',
        'ShuffleLoader · src/components/feedback/ShuffleLoader.tsx',
      ]}
    >
      <Variant label="showToast · Notice">
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            className="app-button app-button--secondary"
            onClick={() => showToast(t('app.showcase.toastMessage'))}
          >
            <Bell size={16} aria-hidden="true" />
            {t('app.showcase.showToast')}
          </Button>
          <Button
            type="button"
            className="app-button app-button--secondary"
            onClick={() => showToast(t('app.showcase.dangerMessage'), true)}
          >
            {t('app.showcase.showErrorToast')}
          </Button>
          <Button
            type="button"
            className="app-button app-button--secondary"
            onClick={() =>
              setNotice({
                message: `${t('app.showcase.noticeMessage')} · ${Date.now() % 1000}`,
                error: false,
              })
            }
          >
            Notice
          </Button>
          <Button
            type="button"
            className="app-button app-button--secondary"
            onClick={() =>
              setNotice({
                message: `${t('app.showcase.dangerMessage')} · ${Date.now() % 1000}`,
                error: true,
              })
            }
          >
            Notice error
          </Button>
        </div>
        <p className="showcase-note">{t('app.showcase.noticeHint')}</p>
        {notice && <Notice error={notice.error}>{notice.message}</Notice>}
      </Variant>
      <Variant label="Modal · ConfirmModal">
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            className="app-button app-button--secondary"
            onClick={() => setModal('modal')}
          >
            <Layers3 size={16} aria-hidden="true" />
            {t('app.showcase.openModal')}
          </Button>
          <Button
            type="button"
            className="app-button app-button--secondary"
            onClick={() => setModal('confirm')}
          >
            ConfirmModal
          </Button>
          <Button
            type="button"
            variant="outline"
            className="app-button app-button--danger"
            onClick={() => setModal('destructive')}
          >
            ConfirmModal · destructive
          </Button>
        </div>
      </Variant>
      <div className="grid gap-5 md:grid-cols-2">
        <Variant label=".app-empty-state">
          <div className="app-empty-state">
            <span>
              <CircleAlert aria-hidden="true" />
            </span>
            <p>{t('app.showcase.emptyState')}</p>
          </div>
        </Variant>
        <Variant label="EmptyMark" source="BattleGlyphs.tsx" duplicate>
          <EmptyMark message={t('app.showcase.emptyState')} />
        </Variant>
      </div>
      <Variant label="ShuffleLoader · RouteLoading">
        <ShuffleLoader />
      </Variant>
      <Variant label=".app-loading-note">
        <div className="app-loading-note">
          <i aria-hidden="true" />
          <span>{t('app.common.loading')}</span>
        </div>
      </Variant>
      <Variant label="TicketGridSkeleton">
        <TicketGridSkeleton label={t('app.common.loading')} count={2} />
      </Variant>
      <div className="grid gap-5 md:grid-cols-2">
        <Variant label="FocusCardSkeleton">
          <FocusCardSkeleton label={t('app.common.loading')} />
        </Variant>
        <Variant label="ListSkeleton">
          <ListSkeleton />
        </Variant>
      </div>
      <Variant label="StatisticsSkeleton">
        <StatisticsSkeleton label={t('app.common.loading')} count={4} />
      </Variant>
      <Variant label="PlayerRecordSkeleton">
        <PlayerRecordSkeleton label={t('app.common.loading')} />
      </Variant>
      <Variant label="AccountPrompt" source="src/features/trial/components/AccountPrompt.tsx">
        <AccountPrompt>{t('landing.trial.statisticsLocked')}</AccountPrompt>
      </Variant>
      {modal === 'modal' && (
        <Modal
          title={t('app.showcase.modalTitle')}
          description={t('app.showcase.modalDescription')}
          onClose={() => setModal(undefined)}
        >
          <p className="m-0 text-sm leading-6 text-muted-foreground">
            {t('app.showcase.modalContent')}
          </p>
          <div className="mt-5 flex justify-end">
            <Button
              type="button"
              className="app-button app-button--primary"
              onClick={() => setModal(undefined)}
            >
              {t('app.common.close')}
            </Button>
          </div>
        </Modal>
      )}
      {(modal === 'confirm' || modal === 'destructive') && (
        <ConfirmModal
          title={t(
            modal === 'destructive'
              ? 'app.showcase.confirmDeleteTitle'
              : 'app.showcase.confirmTitle',
          )}
          description={t('app.showcase.confirmDescription')}
          confirmLabel={modal === 'destructive' ? t('app.common.delete') : undefined}
          destructive={modal === 'destructive'}
          onClose={() => setModal(undefined)}
          onConfirm={() => setModal(undefined)}
        />
      )}
    </ShowcaseSection>
  );
}
