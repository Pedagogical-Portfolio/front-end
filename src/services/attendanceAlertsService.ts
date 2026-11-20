import { apiRequest, apiRequestPaginated, type PaginationMeta } from './apiClient'

export type AttendanceAlertType = 'consecutive_absences' | 'term_absences'
export type AttendanceAlertStatus = 'active' | 'resolved'

export const ATTENDANCE_ALERT_TYPE_LABELS: Record<AttendanceAlertType, string> = {
  consecutive_absences: 'Faltas seguidas',
  term_absences: 'Faltas na etapa',
}

export interface AttendanceAlert {
  id: string
  studentId: string
  studentName: string
  // Telefone da família; vazio quando o cadastro do aluno não tem número.
  contactPhone: string | null
  classroomId: string
  classroomName: string
  termLabel: string
  type: AttendanceAlertType
  absenceCount: number
  anchorDate: string
  lastAbsenceDate: string
  status: AttendanceAlertStatus
  createdAt: string
}

export interface ListAttendanceAlertsParams {
  page?: number
  pageSize?: number
  status?: AttendanceAlertStatus
  classroomId?: string
}

export async function listAttendanceAlerts(
  params: ListAttendanceAlertsParams = {},
): Promise<{ data: AttendanceAlert[]; meta: PaginationMeta }> {
  const search = new URLSearchParams()
  if (params.page) search.set('page', String(params.page))
  if (params.pageSize) search.set('pageSize', String(params.pageSize))
  if (params.status) search.set('status', params.status)
  if (params.classroomId) search.set('classroomId', params.classroomId)
  const query = search.toString()
  return apiRequestPaginated<AttendanceAlert[]>(`/attendance-alerts${query ? `?${query}` : ''}`)
}

export async function fetchActiveAttendanceAlertCount(): Promise<number> {
  return apiRequest<number>('/attendance-alerts/count')
}
