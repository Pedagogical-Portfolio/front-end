import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'
import type { Classroom } from './classroomsService'
import type { Student } from './studentsService'

// academicYear opcional: respostas antigas (cache offline) não trazem o ano.
export type MyClassroom = Classroom & {
  academicYear?: { year: number; startDate: string; endDate: string } | null
}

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
): Promise<{ data: MyClassroom[]; meta: PaginationMeta }> {
  return apiRequestPaginated<MyClassroom[]>(`/my-classrooms${buildQuery(params)}`)
}

export async function listClassroomStudents(classroomId: string): Promise<Student[]> {
  return apiRequest<Student[]>(`/my-classrooms/${classroomId}/students`)
}

export async function listAllMyStudents(): Promise<Student[]> {
  return apiRequest<Student[]>('/my-classrooms/students')
}
