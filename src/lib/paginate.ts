// Page splitting shared by /notes/ and the category lists.
export const PAGE_SIZE = 10;

export interface Page<T> {
  items: T[];
  /** 1-based. */
  page: number;
  pages: number;
}

/** At least one page, so an empty list still has an address. */
export function paginate<T>(items: T[]): Page<T>[] {
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  return Array.from({ length: pages }, (_, i) => ({
    items: items.slice(i * PAGE_SIZE, (i + 1) * PAGE_SIZE),
    page: i + 1,
    pages,
  }));
}

/** The first page keeps the list's own address; later pages add their number. */
export function pagePath(base: string, page: number): string {
  return page === 1 ? base : `${base}${page}/`;
}

export function pageTitle(title: string, page: number): string {
  return page === 1 ? title : `${title} ${page}쪽`;
}
