import { useState } from 'react';
import { Check, RotateCcw, Trash2 } from 'lucide-react';
import { ConfirmModal } from '@/components/feedback/ConfirmModal';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { FilterSelect } from '@/components/ui/FilterControls';
import type { AdminProfile } from '@/data/adminRepository';
import { deleteFeedback, setFeedbackResolved, type Feedback } from '@/data/feedbackRepository';
import { displayDateTime } from '@/features/admin/adminFormat';
import { paginate } from '@/features/admin/adminStats';
import { AdminPagination } from '@/features/admin/components/AdminTable';
import { AdminToolbar } from '@/features/admin/components/AdminToolbar';
import { useModeration } from '@/features/admin/useModeration';
import i18n from '@/i18n';

type FeedbackFilter = 'open' | 'resolved' | 'all';
const FILTERS: FeedbackFilter[] = ['open', 'resolved', 'all'];

const matches = (item: Feedback, filter: FeedbackFilter) =>
  filter === 'all' || item.resolved === (filter === 'resolved');

/** Ideas, problemas y preguntas que llegan desde la portada. Solo superadministración. */
export function AdminFeedback({
  feedback,
  profilesById,
  search,
  filter: filterValue,
  page,
  onChange,
  onOpenAccount,
  onChanged,
}: {
  /** Del más reciente al más antiguo. */
  feedback: Feedback[];
  profilesById: Map<string, AdminProfile>;
  search: string;
  filter: string;
  page: number;
  onChange: (changes: Record<string, string | number | null>) => void;
  onOpenAccount: (id: string) => void;
  /** Vuelve a cargar la consola después de una acción. */
  onChanged: () => Promise<void>;
}) {
  const { busyId, run } = useModeration(onChanged);
  const [deleting, setDeleting] = useState<Feedback>();
  const filter = FILTERS.find((value) => value === filterValue) ?? 'open';
  const searched = feedback.filter((item) =>
    `${item.message} ${item.name ?? ''} ${item.email ?? ''} ${profilesById.get(item.profileId ?? '')?.displayName ?? ''}`
      .toLocaleLowerCase()
      .includes(search.toLocaleLowerCase()),
  );
  const visible = searched.filter((item) => matches(item, filter));
  const current = paginate(visible, page);

  const toggle = ({ id, resolved }: Feedback) =>
    void run(String(id), async () => {
      await setFeedbackResolved(id, !resolved);
      return i18n.t(
        resolved ? 'app.admin.feedback.reopenedToast' : 'app.admin.feedback.resolvedToast',
      );
    });
  const remove = ({ id }: Feedback) =>
    void run(String(id), async () => {
      await deleteFeedback(id);
      return i18n.t('app.admin.feedback.deletedToast');
    });

  return (
    <section className="app-panel admin-panel">
      <AdminToolbar
        search={search}
        onSearch={(value) => onChange({ q: value, pagina: null })}
        searchLabel={i18n.t('app.admin.feedback.search')}
        total={
          visible.length === feedback.length
            ? i18n.t('app.admin.total', { count: feedback.length })
            : i18n.t('app.admin.shownOfTotal', { shown: visible.length, total: feedback.length })
        }
        actions={
          <FilterSelect<FeedbackFilter>
            label={i18n.t('app.admin.filters.status')}
            value={filter}
            onChange={(value) =>
              onChange({ estado: value === 'open' ? null : value, pagina: null })
            }
            options={FILTERS.map((value) => ({
              value,
              label: i18n.t(`app.admin.feedback.filters.${value}`),
              count: searched.filter((item) => matches(item, value)).length,
            }))}
          />
        }
      />
      {visible.length === 0 ? (
        <p className="admin-empty">
          {i18n.t(
            filter === 'open' && !search ? 'app.admin.feedback.none' : 'app.admin.feedback.empty',
          )}
        </p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table min-w-[720px]">
            <thead>
              <tr>
                <th scope="col">{i18n.t('app.admin.feedback.message')}</th>
                <th scope="col">{i18n.t('app.admin.feedback.from')}</th>
                <th scope="col">{i18n.t('app.admin.feedback.date')}</th>
                <th scope="col" className="is-end">
                  <span className="sr-only">{i18n.t('app.common.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {current.rows.map((item) => {
                const profile = profilesById.get(item.profileId ?? '');
                return (
                  <tr key={item.id}>
                    <td className="admin-error">
                      <span className="admin-table__secondary">
                        {i18n.t(`app.admin.feedback.kinds.${item.kind}`)}
                      </span>
                      <p className="whitespace-pre-line">{item.message}</p>
                    </td>
                    <td>
                      {profile && (
                        <button
                          type="button"
                          className="admin-link"
                          onClick={() => onOpenAccount(profile.id)}
                        >
                          {profile.displayName}
                        </button>
                      )}
                      {item.name && <span className="block">{item.name}</span>}
                      {item.email && (
                        <a className="admin-link block" href={`mailto:${item.email}`}>
                          {item.email}
                        </a>
                      )}
                      {!profile && !item.name && !item.email && (
                        <span className="admin-muted">
                          {i18n.t('app.admin.feedback.anonymous')}
                        </span>
                      )}
                    </td>
                    <td className="admin-muted whitespace-nowrap">
                      {displayDateTime(item.createdAt)}
                    </td>
                    <td className="is-end">
                      <ActionMenu
                        label={i18n.t('app.common.optionsFor', { name: item.message.slice(0, 60) })}
                        className="app-button app-button--icon app-button--quiet"
                        actions={[
                          {
                            label: i18n.t(
                              item.resolved
                                ? 'app.admin.feedback.reopen'
                                : 'app.admin.feedback.resolve',
                            ),
                            icon: item.resolved ? RotateCcw : Check,
                            disabled: busyId === String(item.id),
                            onSelect: () => toggle(item),
                          },
                          {
                            label: i18n.t('app.admin.feedback.delete'),
                            icon: Trash2,
                            danger: true,
                            disabled: busyId === String(item.id),
                            onSelect: () => setDeleting(item),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <AdminPagination
        {...current}
        total={visible.length}
        onPage={(next) => onChange({ pagina: next > 1 ? next : null })}
      />
      {deleting && (
        <ConfirmModal
          title={i18n.t('app.admin.feedback.delete')}
          description={i18n.t('app.admin.feedback.deleteConfirm')}
          confirmLabel={i18n.t('app.admin.feedback.delete')}
          destructive
          onClose={() => setDeleting(undefined)}
          onConfirm={() => {
            setDeleting(undefined);
            remove(deleting);
          }}
        />
      )}
    </section>
  );
}
