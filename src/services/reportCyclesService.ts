import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'

// Só 'term' é gerado hoje; os demais existem em ciclos antigos.
export type ReportCycleType = 'term' | 'bimonthly' | 'semesterly' | 'yearly' | 'custom'
export type ReportCycleStatus = 'open' | 'closed' | 'canceled'

export const REPORT_CYCLE_TYPE_LABELS: Record<ReportCycleType, string> = {
  term: 'Etapa',
  bimonthly: 'Bimestral',
  semesterly: 'Semestral',
  yearly: 'Anual',
  custom: 'Personalizado',
}

export const REPORT_CYCLE_STATUS_LABELS: Record<ReportCycleStatus, string> = {
  open: 'Aberto',
  closed: 'Encerrado',
  canceled: 'Cancelado',
}

export const REPORT_CYCLE_STATUS_BADGE_VARIANT: Record<
  ReportCycleStatus,
  'success' | 'neutral' | 'danger'
> = {
  open: 'success',
  closed: 'neutral',
  canceled: 'danger',
}

export interface ReportCycle {
  id: string
  schoolId: string
  academicYearId: string
  title: string
  description: string | null
  type: ReportCycleType
  startDate: string
  dueDate: string
  status: ReportCycleStatus
  createdById: string
  createdAt: string
}

export interface ListParams {
  page?: number
  pageSize?: number
  status?: ReportCycleStatus
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

function buildQuery(params: ListParams): string {
  const search = new URLSearchParams()
  if (params.page) search.set('page', String(params.page))
  if (params.pageSize) search.set('pageSize', String(params.pageSize))
  if (params.status) search.set('status', params.status)
  if (params.sortBy) search.set('sortBy', params.sortBy)
  if (params.sortOrder) search.set('sortOrder', params.sortOrder)
  const query = search.toString()
  return query ? `?${query}` : ''
}

export async function listReportCycles(
  params: ListParams = {},
): Promise<{ data: ReportCycle[]; meta: PaginationMeta }> {
  return apiRequestPaginated<ReportCycle[]>(`/report-cycles${buildQuery(params)}`)
}

export async function fetchReportCycle(id: string): Promise<ReportCycle> {
  return apiRequest<ReportCycle>(`/report-cycles/${id}`)
}

// Sem datas: o ciclo segue a Etapa de origem.
export interface UpdateReportCycleInput {
  title?: string
  description?: string
}

export async function updateReportCycle(
  id: string,
  input: UpdateReportCycleInput,
): Promise<ReportCycle> {
  return apiRequest<ReportCycle>(`/report-cycles/${id}`, { method: 'PATCH', body: input })
}

export async function toggleReportCycleStatus(
  id: string,
  status: ReportCycleStatus,
): Promise<ReportCycle> {
  return apiRequest<ReportCycle>(`/report-cycles/${id}/status`, {
    method: 'PATCH',
    body: { status },
  })
}
