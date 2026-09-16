import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'

export type ReportCycleType = 'bimonthly' | 'semesterly' | 'yearly' | 'custom'
export type ReportCycleStatus = 'open' | 'closed' | 'canceled'

export const REPORT_CYCLE_TYPE_LABELS: Record<ReportCycleType, string> = {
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

// Compartilhado entre a lista de ciclos e o detalhe — mesma cor de status em
// todo lugar que mostra o ciclo.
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

export interface CreateReportCycleInput {
  academicYearId: string
  title: string
  description?: string
  type: ReportCycleType
  startDate: string
  dueDate: string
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

export async function createReportCycle(input: CreateReportCycleInput): Promise<ReportCycle> {
  return apiRequest<ReportCycle>('/report-cycles', { method: 'POST', body: input })
}

// Só título/descrição/datas — nunca academicYearId nem type (o backend
// rejeita: mudar isso depois de criado deixaria o ciclo com
// professores/turmas que não batem mais com as entregas já geradas).
export interface UpdateReportCycleInput {
  title?: string
  description?: string
  startDate?: string
  dueDate?: string
}

export interface ReportCycleFanOutPreview {
  classroomCount: number
  teacherCount: number
  submissionCount: number
  items: { teacherName: string; classroomName: string }[]
}

// Prévia de quantas/quais entregas a criação vai gerar — sem escolher o ano
// letivo certo, o Diretor só descobria o resultado (às vezes zero entregas)
// depois de já ter criado o ciclo.
export async function previewReportCycleFanOut(
  academicYearId: string,
): Promise<ReportCycleFanOutPreview> {
  return apiRequest<ReportCycleFanOutPreview>(
    `/report-cycles/preview?academicYearId=${academicYearId}`,
  )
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
