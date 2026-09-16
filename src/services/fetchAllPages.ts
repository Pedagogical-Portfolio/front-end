import type { PaginationMeta } from './apiClient'

// Teto do backend (`@Max(100)` em pagination-query.dto.ts). Pedir mais que
// isso faz a requisição ser rejeitada, não truncada.
const MAX_PAGE_SIZE = 100

// Teto de segurança do cliente: 20 páginas = 2.000 linhas. Documento maior
// que isso não é para ser impresso, e sem o teto um total errado do servidor
// viraria um laço infinito de requisições.
const MAX_PAGES = 20

export interface AllPagesResult<T> {
  items: T[]
  // Verdadeiro quando o teto foi atingido e ainda havia mais no servidor.
  truncated: boolean
  total: number
}

// Percorre uma listagem paginada até o fim. Os documentos imprimíveis
// precisam do conjunto filtrado inteiro — imprimir só a página visível da
// tabela seria uma pegadinha silenciosa para quem leva o papel para a sala.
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
