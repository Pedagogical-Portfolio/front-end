import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'
import type { Student } from './studentsService'
import type { GrowthMap, PedagogicalRecord } from './pedagogicalRecordsService'

export interface ListParams {
  page?: number
  pageSize?: number
  // Vazio/ausente = todos os filhos vinculados.
  studentIds?: string[]
}

function buildQuery(params: ListParams): string {
  const search = new URLSearchParams()
  if (params.page) search.set('page', String(params.page))
  if (params.pageSize) search.set('pageSize', String(params.pageSize))
  if (params.studentIds?.length) {
    search.set('studentIds', params.studentIds.join(','))
  }
  const query = search.toString()
  return query ? `?${query}` : ''
}

export async function listMyChildren(): Promise<Student[]> {
  return apiRequest<Student[]>('/my-children')
}

export async function listChildRecords(
  params: ListParams = {},
): Promise<{ data: PedagogicalRecord[]; meta: PaginationMeta }> {
  return apiRequestPaginated<PedagogicalRecord[]>(`/my-children/records${buildQuery(params)}`)
}

export async function fetchChildGrowthMap(studentId: string): Promise<GrowthMap> {
  return apiRequest<GrowthMap>(`/my-children/${studentId}/growth-map`)
}
