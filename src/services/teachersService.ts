import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'

export interface Teacher {
  id: string
  name: string
  email: string
  phone: string | null
  schoolId: string | null
  status: string
  createdAt: string
}

export interface CreatedTeacher extends Teacher {
  // Mostrada uma única vez, na resposta da criação — mesmo padrão de
  // coordinatorsService.ts.
  temporaryPassword: string
}

export interface CreateTeacherInput {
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

export async function listTeachers(
  params: ListParams = {},
): Promise<{ data: Teacher[]; meta: PaginationMeta }> {
  return apiRequestPaginated<Teacher[]>(`/teachers${buildQuery(params)}`)
}

export async function createTeacher(input: CreateTeacherInput): Promise<CreatedTeacher> {
  return apiRequest<CreatedTeacher>('/teachers', { method: 'POST', body: input })
}

export async function toggleTeacherStatus(
  id: string,
  status: 'active' | 'inactive',
): Promise<Teacher> {
  return apiRequest<Teacher>(`/teachers/${id}/status`, {
    method: 'PATCH',
    body: { status },
  })
}
