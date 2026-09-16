import { apiRequestPaginated, apiRequest, apiDownload, type PaginationMeta } from './apiClient'
import type { ReportSubmission, ReportSubmissionStatus } from './reportSubmissionsService'
import { triggerBrowserDownload } from '@/utils/download'

// O Professor não tem acesso a GET /report-cycles (só principal/coordinator
// podem listar ciclos), então o backend já devolve título/prazo do ciclo
// resolvidos em cada entrega própria — ver ReportSubmissionsService.findMine.
export interface MyReportSubmission extends ReportSubmission {
  reportCycleTitle: string
  reportCycleDueDate: string | null
}

export interface ListParams {
  page?: number
  pageSize?: number
  reportCycleId?: string
  classroomId?: string
  status?: ReportSubmissionStatus
}

function buildQuery(params: ListParams): string {
  const search = new URLSearchParams()
  if (params.page) search.set('page', String(params.page))
  if (params.pageSize) search.set('pageSize', String(params.pageSize))
  if (params.reportCycleId) search.set('reportCycleId', params.reportCycleId)
  if (params.classroomId) search.set('classroomId', params.classroomId)
  if (params.status) search.set('status', params.status)
  const query = search.toString()
  return query ? `?${query}` : ''
}

// Visão do Professor — só as próprias entregas.
export async function listMyReportSubmissions(
  params: ListParams = {},
): Promise<{ data: MyReportSubmission[]; meta: PaginationMeta }> {
  return apiRequestPaginated<MyReportSubmission[]>(`/my-report-submissions${buildQuery(params)}`)
}

export async function uploadMyReportSubmissionFile(
  id: string,
  file: File,
  teacherNotes?: string,
): Promise<MyReportSubmission> {
  const formData = new FormData()
  formData.append('file', file)
  if (teacherNotes) formData.append('teacherNotes', teacherNotes)
  return apiRequest<MyReportSubmission>(`/my-report-submissions/${id}/file`, {
    method: 'POST',
    body: formData,
  })
}

export async function downloadMyReportSubmissionFile(
  id: string,
  fileName: string,
): Promise<void> {
  const blob = await apiDownload(`/my-report-submissions/${id}/file`)
  triggerBrowserDownload(blob, fileName)
}
