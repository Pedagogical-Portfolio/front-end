import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'
import type { AcademicTerm } from './assessmentsService'

export type AcademicYearStatus = 'active' | 'inactive'

export interface AcademicYear {
  id: string
  schoolId: string
  year: number
  startDate: string
  endDate: string
  status: AcademicYearStatus
  createdAt: string
}

export interface CreateAcademicYearInput {
  year: number
  startDate: string
  endDate: string
}

export type UpdateAcademicYearInput = Partial<CreateAcademicYearInput>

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

export async function listAcademicYears(
  params: ListParams = {},
): Promise<{ data: AcademicYear[]; meta: PaginationMeta }> {
  return apiRequestPaginated<AcademicYear[]>(`/academic-years${buildQuery(params)}`)
}

export async function fetchAcademicYear(id: string): Promise<AcademicYear> {
  return apiRequest<AcademicYear>(`/academic-years/${id}`)
}

export async function createAcademicYear(input: CreateAcademicYearInput): Promise<AcademicYear> {
  return apiRequest<AcademicYear>('/academic-years', { method: 'POST', body: input })
}

export async function updateAcademicYear(
  id: string,
  input: UpdateAcademicYearInput,
): Promise<AcademicYear> {
  return apiRequest<AcademicYear>(`/academic-years/${id}`, { method: 'PATCH', body: input })
}

export async function toggleAcademicYearStatus(
  id: string,
  status: AcademicYearStatus,
): Promise<AcademicYear> {
  return apiRequest<AcademicYear>(`/academic-years/${id}/status`, {
    method: 'PATCH',
    body: { status },
  })
}

export interface UpdateAcademicYearTermInput {
  id: string
  startDate: string
  endDate: string
}

// Sempre as 3 etapas de uma vez (nunca uma por vez) — são interdependentes,
// ver comentário do endpoint no backend (academic-years.service.ts).
export async function updateAcademicYearTerms(
  academicYearId: string,
  terms: UpdateAcademicYearTermInput[],
): Promise<AcademicTerm[]> {
  return apiRequest<AcademicTerm[]>(`/academic-years/${academicYearId}/terms`, {
    method: 'PATCH',
    body: { terms },
  })
}
