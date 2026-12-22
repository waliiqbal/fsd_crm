const PAGE_SIZE = 50;

export function paginate<T>(rows: T[], page = 1) {
  return {
    items: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    total: rows.length,
    page,
    pages: Math.max(1, Math.ceil(rows.length / PAGE_SIZE)),
  };
}
