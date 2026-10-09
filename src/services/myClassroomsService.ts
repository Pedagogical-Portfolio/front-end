import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'
import type { Classroom } from './classroomsService'
import type { Student } from './studentsService'

export interface ListParams {
  page?: number
  pageSize?: number
}

function buildQuery(params: ListParams): string {
  const search = new URLSearchParams()
  if (params.page) search.set('page', String(params.page))
  if (params.pageSize) search.set('pageSize', String(params.pageSize))
  const query = search.toString()
  return query ? `?${query}` : ''
}

export async function listMyClassrooms(
  params: ListParams = {},
): Promise<{ data: Classroom[]; meta: PaginationMeta }> {
  return apiRequestPaginated<Classroom[]>(`/my-classrooms${buildQuery(params)}`)
}

export async function listClassroomStudents(classroomId: string): Promise<Student[]> {
  return apiRequest<Student[]>(`/my-classrooms/${classroomId}/students`)
}

export async function listAllMyStudents(): Promise<Student[]> {
  return apiRequest<Student[]>('/my-classrooms/students')
}
