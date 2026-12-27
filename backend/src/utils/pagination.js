export function getPagination(
  { page, limit } = {},
  { defaultLimit = 12, maxLimit = 100 } = {},
) {
  const parsedLimit = Number.parseInt(limit, 10);
  const parsedPage = Number.parseInt(page, 10);
  const safeLimit = Math.min(
    Math.max(Number.isFinite(parsedLimit) ? parsedLimit : defaultLimit, 1),
    maxLimit,
  );
  const safePage = Math.max(Number.isFinite(parsedPage) ? parsedPage : 1, 1);

  return {
    page: safePage,
    limit: safeLimit,
    skip: (safePage - 1) * safeLimit,
  };
}

export function buildPaginationMeta({ page, limit, total }) {
  const safeTotal = Math.max(Number(total) || 0, 0);
  const totalPages = Math.ceil(safeTotal / limit);

  return {
    page,
    limit,
    total: safeTotal,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}
