import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'

export type ClassroomStatus = 'active' | 'inactive'

export interface Classroom {
  id: string
  name: string
  academicYearId: string
  schoolId: string
  // Relatório Diário (sono/alimentação/higiene/humor) — nem toda turma
  // precisa, é um toggle manual do Coordenador (mais relevante pra
  // berçário/maternal).
  dailyLogEnabled: boolean
  status: ClassroomStatus
  createdAt: string
}

export interface CreateClassroomInput {
  name: string
  academicYearId: string
  dailyLogEnabled?: boolean
}

export type UpdateClassroomInput = Partial<CreateClassroomInput>

export interface ListParams {
  page?: number
  pageSize?: number
  search?: string
  status?: ClassroomStatus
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

export async function listClassrooms(
  params: ListParams = {},
): Promise<{ data: Classroom[]; meta: PaginationMeta }> {
  return apiRequestPaginated<Classroom[]>(`/classrooms${buildQuery(params)}`)
}

export async function createClassroom(input: CreateClassroomInput): Promise<Classroom> {
  return apiRequest<Classroom>('/classrooms', { method: 'POST', body: input })
}

export async function updateClassroom(
  id: string,
  input: UpdateClassroomInput,
): Promise<Classroom> {
  return apiRequest<Classroom>(`/classrooms/${id}`, { method: 'PATCH', body: input })
}

export async function toggleClassroomStatus(
  id: string,
  status: ClassroomStatus,
): Promise<Classroom> {
  return apiRequest<Classroom>(`/classrooms/${id}/status`, {
    method: 'PATCH',
    body: { status },
  })
}
