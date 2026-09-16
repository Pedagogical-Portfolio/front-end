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

// Filhos vinculados ao responsável (não paginado — poucos por conta).
export async function listMyChildren(): Promise<Student[]> {
  return apiRequest<Student[]>('/my-children')
}

// Timeline de registros pedagógicos dos filhos (opcionalmente de um só).
export async function listChildRecords(
  params: ListParams = {},
): Promise<{ data: PedagogicalRecord[]; meta: PaginationMeta }> {
  return apiRequestPaginated<PedagogicalRecord[]>(`/my-children/records${buildQuery(params)}`)
}

// Mapa de crescimento por Campo de Experiência de um filho — histórico
// completo, sem filtro de período (é "como ele está hoje", não um
// documento fechado de uma janela de tempo).
export async function fetchChildGrowthMap(studentId: string): Promise<GrowthMap> {
  return apiRequest<GrowthMap>(`/my-children/${studentId}/growth-map`)
}
