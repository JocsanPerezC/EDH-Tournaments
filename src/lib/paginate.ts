/** Página pedida (desde 1), ajustada al rango válido, y sus filas. */
export function paginate<T>(rows: T[], page: number, size: number) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  return {
    page: current,
    pages,
    from: rows.length ? (current - 1) * size + 1 : 0,
    to: Math.min(current * size, rows.length),
    rows: rows.slice((current - 1) * size, current * size),
  };
}
