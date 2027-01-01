import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import i18n from '@/i18n';

/** «1–10 de 34» y los botones para pasar de página, si hay más de una. */
export function Pagination({
  page,
  pages,
  from,
  to,
  total,
  onPage,
  className,
}: {
  page: number;
  pages: number;
  from: number;
  to: number;
  total: number;
  onPage: (page: number) => void;
  className?: string;
}) {
  if (total === 0) return null;
  return (
    <nav className={cn('app-pagination', className)} aria-label={i18n.t('app.pagination.label')}>
      <span className="app-pagination__range">
        {i18n.t('app.pagination.range', { from, to, total })}
      </span>
      {pages > 1 && (
        <span className="app-pagination__controls">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="app-button app-button--secondary"
            disabled={page <= 1}
            aria-label={i18n.t('app.pagination.previous')}
            onClick={() => onPage(page - 1)}
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </Button>
          <span aria-current="page">{i18n.t('app.pagination.page', { page, pages })}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="app-button app-button--secondary"
            disabled={page >= pages}
            aria-label={i18n.t('app.pagination.next')}
            onClick={() => onPage(page + 1)}
          >
            <ChevronRight size={16} aria-hidden="true" />
          </Button>
        </span>
      )}
    </nav>
  );
}
