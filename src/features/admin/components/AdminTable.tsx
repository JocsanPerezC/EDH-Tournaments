import type { ComponentProps } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { AdminProfile } from '@/data/adminRepository';
import { Avatar } from '@/components/ui/Avatar';
import { Pagination } from '@/components/ui/Pagination';
import type { SortState } from '@/features/admin/adminStats';
import i18n from '@/i18n';

/** Encabezado de columna que ordena la tabla; anuncia el orden actual con aria-sort. */
export function SortHeader<K extends string>({
  label,
  sortKey,
  sort,
  onSort,
  end = false,
}: {
  label: string;
  sortKey: K;
  sort: SortState<K>;
  onSort: (key: K) => void;
  end?: boolean;
}) {
  const active = sort.key === sortKey;
  const Icon = !active ? ArrowUpDown : sort.direction === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th
      scope="col"
      className={end ? 'is-end' : undefined}
      aria-sort={active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        className={`admin-sort${active ? ' is-active' : ''}`}
        title={i18n.t('app.admin.table.sortBy', { column: label })}
        onClick={() => onSort(sortKey)}
      >
        {label}
        <Icon aria-hidden="true" />
      </button>
    </th>
  );
}

export const AdminPagination = (props: ComponentProps<typeof Pagination>) => (
  <Pagination {...props} className="admin-pagination" />
);

/** Dueño de un torneo, evento o sede; abre el detalle de su cuenta si todavía existe. */
export function Organizer({
  profile,
  onOpen,
}: {
  profile?: AdminProfile;
  onOpen: (id: string) => void;
}) {
  const content = (
    <>
      <Avatar
        name={profile ? profile.nickname || profile.displayName : '?'}
        src={profile?.avatarUrl}
        className="admin-account__avatar"
      />
      <span className={profile ? undefined : 'admin-muted'}>
        {profile?.displayName ?? i18n.t('app.admin.organizerRemoved')}
      </span>
    </>
  );
  return profile ? (
    <button
      type="button"
      className="admin-account admin-link"
      aria-label={i18n.t('app.admin.accounts.openDetail', { name: profile.displayName })}
      onClick={() => onOpen(profile.id)}
    >
      {content}
    </button>
  ) : (
    <span className="admin-account">{content}</span>
  );
}

/** Visibilidad de un torneo, evento o sede; lo que ocultó administración va en rojo. */
export function Visibility({
  isPublic,
  hidden = false,
  label,
}: {
  isPublic: boolean;
  hidden?: boolean;
  label?: string;
}) {
  return (
    <span className={`admin-pill${hidden ? ' is-danger' : isPublic ? ' is-public' : ''}`}>
      {hidden
        ? i18n.t('app.admin.hidden')
        : (label ?? i18n.t(isPublic ? 'app.admin.public' : 'app.admin.private'))}
    </span>
  );
}
