import type { PaginationMeta } from './apiClient'

// Teto do backend (@Max(100)): pedir mais é rejeitado, não truncado.
const MAX_PAGE_SIZE = 100

// Teto do cliente (2.000 linhas): evita laço infinito com um total errado.
const MAX_PAGES = 20

export interface AllPagesResult<T> {
  items: T[]
  truncated: boolean
  total: number
}

export async function fetchAllPages<T>(
  fetchPage: (page: number, pageSize: number) => Promise<{ data: T[]; meta: PaginationMeta }>,
): Promise<AllPagesResult<T>> {
  const items: T[] = []
  let page = 1
  let total = 0

  for (;;) {
    const result = await fetchPage(page, MAX_PAGE_SIZE)
    items.push(...result.data)
    total = result.meta.total

    const reachedEnd = items.length >= total || result.data.length === 0
    if (reachedEnd) {
      return { items, truncated: false, total }
    }
    if (page >= MAX_PAGES) {
      return { items, truncated: true, total }
    }
    page += 1
  }
}
