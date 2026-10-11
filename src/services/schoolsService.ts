import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'

export interface SchoolOption {
  id: string
  name: string
  status: string
}

export interface School extends SchoolOption {
  cnpj: string
  networkId: string
  createdAt: string
}

export interface CreateSchoolInput {
  name: string
  cnpj: string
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

export async function listSchools(): Promise<SchoolOption[]> {
  const result = await apiRequestPaginated<School[]>('/schools?pageSize=100')
  return result.data
}

export async function listSchoolsPaginated(
  params: ListParams = {},
): Promise<{ data: School[]; meta: PaginationMeta }> {
  return apiRequestPaginated<School[]>(`/schools${buildQuery(params)}`)
}

export async function createSchool(input: CreateSchoolInput): Promise<School> {
  return apiRequest<School>('/schools', { method: 'POST', body: input })
}

export async function toggleSchoolStatus(
  id: string,
  status: 'active' | 'inactive',
): Promise<School> {
  return apiRequest<School>(`/schools/${id}/status`, {
    method: 'PATCH',
    body: { status },
  })
}

export async function updateSchool(id: string, input: Partial<CreateSchoolInput>): Promise<School> {
  return apiRequest<School>(`/schools/${id}`, { method: 'PATCH', body: input })
}
