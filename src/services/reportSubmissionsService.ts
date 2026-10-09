import { apiRequest, apiRequestPaginated, apiDownload, type PaginationMeta } from './apiClient'
import { triggerBrowserDownload } from '@/utils/download'

export type ReportSubmissionStatus =
  | 'pending'
  | 'submitted'
  | 'in_review'
  | 'returned'
  | 'approved'

export const REPORT_SUBMISSION_STATUS_LABELS: Record<ReportSubmissionStatus, string> = {
  pending: 'Pendente',
  submitted: 'Entregue',
  in_review: 'Em revisão',
  returned: 'Devolvido',
  approved: 'Aprovado',
}

export type ReportSubmissionType = 'frequencia' | 'avaliacao' | 'conteudo'

export const REPORT_SUBMISSION_TYPES: ReportSubmissionType[] = [
  'frequencia',
  'avaliacao',
  'conteudo',
]

export const REPORT_SUBMISSION_TYPE_LABELS: Record<ReportSubmissionType, string> = {
  frequencia: 'Frequência',
  avaliacao: 'Avaliação',
  conteudo: 'Conteúdo',
}

// Só 'pending' em amarelo; 'submitted'/'in_review' em azul ("já enviei, aguardando revisão").
export const REPORT_SUBMISSION_STATUS_BADGE_VARIANT: Record<
  ReportSubmissionStatus,
  'highlight' | 'info' | 'danger' | 'success'
> = {
  pending: 'highlight',
  submitted: 'info',
  in_review: 'info',
  returned: 'danger',
  approved: 'success',
}

export interface ReportSubmission {
  id: string
  schoolId: string
  reportCycleId: string
  teacherId: string
  classroomId: string
  type: ReportSubmissionType
  status: ReportSubmissionStatus
  fileName: string | null
  fileSize: number | null
  teacherNotes: string | null
  submittedAt: string | null
  reviewedById: string | null
  // Resolvido no backend: o revisor pode ser Coordenador ou Diretor.
  reviewedByName: string | null
  reviewedAt: string | null
  returnReason: string | null
  createdAt: string
}

export interface ReportSubmissionStats {
  total: number
  awaitingReview: number
  deliveryRate: number | null
  byStatus: Partial<Record<ReportSubmissionStatus, number>>
}

export interface ListParams {
  page?: number
  pageSize?: number
  reportCycleId?: string
  teacherId?: string
  classroomId?: string
  status?: ReportSubmissionStatus
  type?: ReportSubmissionType
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

function buildQuery(params: ListParams): string {
  const search = new URLSearchParams()
  if (params.page) search.set('page', String(params.page))
  if (params.pageSize) search.set('pageSize', String(params.pageSize))
  if (params.reportCycleId) search.set('reportCycleId', params.reportCycleId)
  if (params.teacherId) search.set('teacherId', params.teacherId)
  if (params.classroomId) search.set('classroomId', params.classroomId)
  if (params.status) search.set('status', params.status)
  if (params.type) search.set('type', params.type)
  if (params.sortBy) search.set('sortBy', params.sortBy)
  if (params.sortOrder) search.set('sortOrder', params.sortOrder)
  const query = search.toString()
  return query ? `?${query}` : ''
}

export async function listReportSubmissions(
  params: ListParams = {},
): Promise<{ data: ReportSubmission[]; meta: PaginationMeta }> {
  return apiRequestPaginated<ReportSubmission[]>(`/report-submissions${buildQuery(params)}`)
}

export async function fetchReportSubmissionStats(
  reportCycleId?: string,
): Promise<ReportSubmissionStats> {
  const query = reportCycleId ? `?reportCycleId=${reportCycleId}` : ''
  return apiRequest<ReportSubmissionStats>(`/report-submissions/stats${query}`)
}

export async function approveReportSubmission(id: string): Promise<ReportSubmission> {
  return apiRequest<ReportSubmission>(`/report-submissions/${id}/approve`, { method: 'PATCH' })
}

export async function returnReportSubmission(
  id: string,
  reason: string,
): Promise<ReportSubmission> {
  return apiRequest<ReportSubmission>(`/report-submissions/${id}/return`, {
    method: 'PATCH',
    body: { reason },
  })
}

export async function downloadReportSubmissionFile(
  id: string,
  fileName: string,
): Promise<void> {
  const blob = await apiDownload(`/report-submissions/${id}/file`)
  triggerBrowserDownload(blob, fileName)
}
