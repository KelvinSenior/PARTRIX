export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export type PageRequest = {
  page: number;
  pageSize: number;
  skip: number;
  take: number;
};

export type Paginated<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

type ParamSource = URLSearchParams | Record<string, string | string[] | undefined> | null | undefined;

function readParam(source: ParamSource, key: string) {
  if (!source) return undefined;
  if (source instanceof URLSearchParams) return source.get(key) ?? undefined;
  const value = source[key];
  return Array.isArray(value) ? value[0] : value;
}

function toPositiveInt(value: unknown, fallback: number) {
  const parsed = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : fallback;
}

/** Normalises page/pageSize input (query params or numbers) into skip/take. */
export function toPageRequest(input: { page?: unknown; pageSize?: unknown } = {}, defaultPageSize = DEFAULT_PAGE_SIZE): PageRequest {
  const page = toPositiveInt(input.page, 1);
  const pageSize = Math.min(MAX_PAGE_SIZE, toPositiveInt(input.pageSize, defaultPageSize));
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

/** Reads `page` / `pageSize` (or prefixed names such as `paymentsPage`) from query params. */
export function parsePageParams(source: ParamSource, options: { pageKey?: string; sizeKey?: string; defaultPageSize?: number } = {}) {
  return toPageRequest(
    {
      page: readParam(source, options.pageKey ?? "page"),
      pageSize: readParam(source, options.sizeKey ?? "pageSize"),
    },
    options.defaultPageSize,
  );
}

export function toPaginated<T>(items: T[], total: number, request: Pick<PageRequest, "page" | "pageSize">): Paginated<T> {
  return {
    items,
    total,
    page: request.page,
    pageSize: request.pageSize,
    pageCount: Math.max(1, Math.ceil(total / request.pageSize)),
  };
}

/**
 * Walks a query in batches (for exports) so no single request loads an
 * unbounded number of rows into memory.
 */
export async function* iterateInBatches<T>(fetchBatch: (skip: number, take: number) => Promise<T[]>, batchSize = 1000) {
  for (let skip = 0; ; skip += batchSize) {
    const batch = await fetchBatch(skip, batchSize);
    for (const item of batch) yield item;
    if (batch.length < batchSize) return;
  }
}

/** Builds a URL for another page, keeping every other query parameter. */
export function pageHref(basePath: string, params: Record<string, string | undefined>, page: number, pageKey = "page") {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value && key !== pageKey) search.set(key, value);
  }
  if (page > 1) search.set(pageKey, String(page));
  const query = search.toString();
  return query ? `${basePath}?${query}` : basePath;
}
