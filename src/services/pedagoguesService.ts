import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'

export interface Pedagogue {
  id: string
  name: string
  email: string
  phone: string | null
  schoolId: string | null
  status: string
  createdAt: string
}

export interface CreatedPedagogue extends Pedagogue {
  // Mostrada uma única vez, na resposta da criação — mesmo padrão de
  // teachersService.ts/coordinatorsService.ts.
  temporaryPassword: string
}

export interface CreatePedagogueInput {
  name: string
  email: string
  phone: string
}

export interface ListParams {
  page?: number
  pageSize?: number
  search?: string
  status?: string
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

function buildQuery(params: ListParams): string {
  const search = new URLSearchParams()
  if (params.page) search.set('page', String(params.page))
  if (params.pageSize) search.set('pageSize', String(params.pageSize))
  if (params.search) search.set('search', params.search)
  if (params.status) search.set('status', params.status)
  if (params.sortBy) search.set('sortBy', params.sortBy)
  if (params.sortOrder) search.set('sortOrder', params.sortOrder)
  const query = search.toString()
  return query ? `?${query}` : ''
}

export async function listPedagogues(
  params: ListParams = {},
): Promise<{ data: Pedagogue[]; meta: PaginationMeta }> {
  return apiRequestPaginated<Pedagogue[]>(`/pedagogues${buildQuery(params)}`)
}

export async function createPedagogue(input: CreatePedagogueInput): Promise<CreatedPedagogue> {
  return apiRequest<CreatedPedagogue>('/pedagogues', { method: 'POST', body: input })
}

export async function togglePedagogueStatus(
  id: string,
  status: 'active' | 'inactive',
): Promise<Pedagogue> {
  return apiRequest<Pedagogue>(`/pedagogues/${id}/status`, {
    method: 'PATCH',
    body: { status },
  })
}
