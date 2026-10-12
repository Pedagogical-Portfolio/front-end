import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'

export type TeacherAssignmentStatus = 'active' | 'inactive'

export interface TeacherAssignment {
  id: string
  teacherId: string
  classroomId: string
  schoolId: string
  status: TeacherAssignmentStatus
  createdAt: string
}

export interface CreateTeacherAssignmentsInput {
  teacherId: string
  classroomIds: string[]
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

export async function listTeacherAssignments(
  params: ListParams = {},
): Promise<{ data: TeacherAssignment[]; meta: PaginationMeta }> {
  return apiRequestPaginated<TeacherAssignment[]>(`/teacher-assignments${buildQuery(params)}`)
}

export async function toggleTeacherAssignmentStatus(
  id: string,
  status: TeacherAssignmentStatus,
): Promise<TeacherAssignment> {
  return apiRequest<TeacherAssignment>(`/teacher-assignments/${id}/status`, {
    method: 'PATCH',
    body: { status },
  })
}

// Tudo ou nada: se uma turma do lote já é do professor, nenhuma é atribuída.
export async function createTeacherAssignments(
  input: CreateTeacherAssignmentsInput,
): Promise<TeacherAssignment[]> {
  return apiRequest<TeacherAssignment[]>('/teacher-assignments/batch', {
    method: 'POST',
    body: input,
  })
}
