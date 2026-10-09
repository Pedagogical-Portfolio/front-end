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

// Os 3 blocos que compõem a entrega de uma etapa — cada um é uma
// ReportSubmission própria, com status/arquivo/revisão independentes
// (item 1 do pedido de ajustes: antes era um arquivo genérico só).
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

// Compartilhado entre a tela do Professor (envia) e a do Coordenador/Diretor
// (revisa) — o mesmo status precisa ter sempre a mesma cor nas duas telas.
// 'pending' (ninguém entregou ainda) e 'submitted'/'in_review' (já entregue,
// só falta a revisão) usavam a MESMA cor de destaque — bug relatado pelo
// usuário: no painel de blocos da etapa (Frequência/Avaliação/Conteúdo)
// ficava impossível diferenciar "ainda preciso enviar" de "já enviei,
// aguardando revisão" batendo o olho. Agora só 'pending' fica no amarelo de
// pendência; 'submitted'/'in_review' passam para azul informativo — "em
// andamento, mas a ação não é mais sua" tem cor própria, tanto pro professor
// quanto pro revisor (que também se beneficia de saber quem já entregou).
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
  // Resolvido pelo backend (ReportSubmissionsService.withReviewerNames) —
  // reviewedById pode ser Coordenador ou Diretor, e nenhum dos dois papéis
  // aparece na lista de professores já carregada nas telas que mostram isso.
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

// Visão do Diretor/Coordenador (toda a escola) — a visão do Professor é
// myReportSubmissionsService, mesma separação do backend.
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
