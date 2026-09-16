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

export interface CreateTeacherAssignmentInput {
  teacherId: string
  classroomId: string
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

export async function createTeacherAssignment(
  input: CreateTeacherAssignmentInput,
): Promise<TeacherAssignment> {
  return apiRequest<TeacherAssignment>('/teacher-assignments', {
    method: 'POST',
    body: input,
  })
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
