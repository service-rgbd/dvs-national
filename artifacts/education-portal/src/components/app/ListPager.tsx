type ListPagerProps = {
  page: number;
  pageCount: number;
  onPage: (page: number) => void;
};

export const LIST_PAGE_SIZE = 10;

export function ListPager({ page, pageCount, onPage }: ListPagerProps) {
  if (pageCount <= 1) return null;
  return (
    <div className="list-pager" role="navigation" aria-label="Pages">
      <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Précédent
      </button>
      <span>
        {page} / {pageCount}
      </span>
      <button type="button" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>
        Suivant
      </button>
    </div>
  );
}

export function pageSlice<T>(items: T[], page: number, size = LIST_PAGE_SIZE): T[] {
  const start = (Math.max(1, page) - 1) * size;
  return items.slice(start, start + size);
}

export function pageCountOf(total: number, size = LIST_PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / size));
}
