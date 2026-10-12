import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'
import type { UpdateAccountInput } from './staffService'

export interface Coordinator {
  id: string
  name: string
  email: string
  phone: string | null
  schoolId: string | null
  status: string
  createdAt: string
}

export interface CreatedCoordinator extends Coordinator {
  // Mostrada uma única vez, nunca persistida.
  temporaryPassword: string
}

export interface CreateCoordinatorInput {
  name: string
  email: string
  phone: string
  schoolId: string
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

export async function listCoordinators(
  params: ListParams = {},
): Promise<{ data: Coordinator[]; meta: PaginationMeta }> {
  return apiRequestPaginated<Coordinator[]>(`/coordinators${buildQuery(params)}`)
}

export async function createCoordinator(
  input: CreateCoordinatorInput,
): Promise<CreatedCoordinator> {
  return apiRequest<CreatedCoordinator>('/coordinators', { method: 'POST', body: input })
}

export async function toggleCoordinatorStatus(
  id: string,
  status: 'active' | 'inactive',
): Promise<Coordinator> {
  return apiRequest<Coordinator>(`/coordinators/${id}/status`, {
    method: 'PATCH',
    body: { status },
  })
}

export async function updateCoordinator(id: string, input: UpdateAccountInput): Promise<Coordinator> {
  return apiRequest<Coordinator>(`/coordinators/${id}`, { method: 'PATCH', body: input })
}

export async function resetCoordinatorPassword(id: string): Promise<{ id: string; email: string; temporaryPassword: string }> {
  return apiRequest(`/coordinators/${id}/password-reset`, { method: 'PATCH' })
}
