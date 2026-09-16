import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'

export type EnrollmentStatus = 'active' | 'inactive'

export interface Enrollment {
  id: string
  studentId: string
  classroomId: string
  schoolId: string
  startDate: string
  endDate: string | null
  status: EnrollmentStatus
  createdAt: string
}

export interface CreateEnrollmentInput {
  studentId: string
  classroomId: string
  startDate: string
}

export interface ListParams {
  page?: number
  pageSize?: number
  search?: string
  status?: string
  studentId?: string
  classroomId?: string
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

function buildQuery(params: ListParams): string {
  const search = new URLSearchParams()
  if (params.page) search.set('page', String(params.page))
  if (params.pageSize) search.set('pageSize', String(params.pageSize))
  if (params.search) search.set('search', params.search)
  if (params.status) search.set('status', params.status)
  if (params.studentId) search.set('studentId', params.studentId)
  if (params.classroomId) search.set('classroomId', params.classroomId)
  if (params.sortBy) search.set('sortBy', params.sortBy)
  if (params.sortOrder) search.set('sortOrder', params.sortOrder)
  const query = search.toString()
  return query ? `?${query}` : ''
}

export async function listEnrollments(
  params: ListParams = {},
): Promise<{ data: Enrollment[]; meta: PaginationMeta }> {
  return apiRequestPaginated<Enrollment[]>(`/enrollments${buildQuery(params)}`)
}

export async function createEnrollment(input: CreateEnrollmentInput): Promise<Enrollment> {
  return apiRequest<Enrollment>('/enrollments', { method: 'POST', body: input })
}

export async function toggleEnrollmentStatus(
  id: string,
  status: EnrollmentStatus,
): Promise<Enrollment> {
  return apiRequest<Enrollment>(`/enrollments/${id}/status`, {
    method: 'PATCH',
    body: { status },
  })
}
