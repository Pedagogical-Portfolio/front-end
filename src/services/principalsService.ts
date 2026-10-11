import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'

export interface Principal {
  id: string
  name: string
  email: string
  phone: string | null
  schoolId: string | null
  status: string
  createdAt: string
}

export interface CreatedPrincipal extends Principal {
  // Mostrada uma única vez, nunca persistida.
  temporaryPassword: string
}

export interface CreatePrincipalInput {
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

export async function listPrincipals(
  params: ListParams = {},
): Promise<{ data: Principal[]; meta: PaginationMeta }> {
  return apiRequestPaginated<Principal[]>(`/principals${buildQuery(params)}`)
}

export async function createPrincipal(input: CreatePrincipalInput): Promise<CreatedPrincipal> {
  return apiRequest<CreatedPrincipal>('/principals', { method: 'POST', body: input })
}

export async function togglePrincipalStatus(
  id: string,
  status: 'active' | 'inactive',
): Promise<Principal> {
  return apiRequest<Principal>(`/principals/${id}/status`, {
    method: 'PATCH',
    body: { status },
  })
}
