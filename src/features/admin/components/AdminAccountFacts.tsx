import type { AdminProfile } from '@/data/adminRepository';
import type { ManagedUser } from '@/data/adminUsersRepository';
import { displayDate, displayDateTime } from '@/features/admin/adminFormat';
import i18n from '@/i18n';

/** Correo, alta, estado y último acceso; lo privado solo lo ve el superadministrador. */
export function AdminAccountFacts({
  profile,
  managed,
  isSuperAdmin,
}: {
  profile: AdminProfile;
  managed?: ManagedUser;
  isSuperAdmin: boolean;
}) {
  return (
    <dl className="admin-detail__facts">
      <div>
        <dt>{i18n.t('app.admin.accounts.email')}</dt>
        <dd>{isSuperAdmin ? (managed?.email ?? '—') : i18n.t('app.admin.restricted')}</dd>
      </div>
      <div>
        <dt>{i18n.t('app.admin.accounts.registeredAt')}</dt>
        <dd>{displayDate(profile.createdAt)}</dd>
      </div>
      <div>
        <dt>{i18n.t('app.admin.detail.status')}</dt>
        <dd>
          {profile.suspendedAt
            ? i18n.t('app.admin.detail.suspendedSince', {
                date: displayDate(profile.suspendedAt),
              })
            : i18n.t('app.admin.detail.active')}
        </dd>
      </div>
      <div>
        <dt>{i18n.t('app.admin.accounts.lastAccess')}</dt>
        <dd>
          {!isSuperAdmin
            ? i18n.t('app.admin.restricted')
            : managed?.lastAccess
              ? displayDateTime(managed.lastAccess.accessedAt)
              : i18n.t('app.admin.noRecords')}
        </dd>
      </div>
    </dl>
  );
}
