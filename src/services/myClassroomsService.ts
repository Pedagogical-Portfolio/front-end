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

// Turmas vigentes às quais o professor está vinculado (seção 2.1).
export async function listMyClassrooms(
  params: ListParams = {},
): Promise<{ data: Classroom[]; meta: PaginationMeta }> {
  return apiRequestPaginated<Classroom[]>(`/my-classrooms${buildQuery(params)}`)
}

// Alunos matriculados numa turma do próprio professor (não paginado).
export async function listClassroomStudents(classroomId: string): Promise<Student[]> {
  return apiRequest<Student[]>(`/my-classrooms/${classroomId}/students`)
}

// Alunos de todas as turmas do professor numa só chamada — usado para
// resolver nomes sem disparar um request por turma.
export async function listAllMyStudents(): Promise<Student[]> {
  return apiRequest<Student[]>('/my-classrooms/students')
}
