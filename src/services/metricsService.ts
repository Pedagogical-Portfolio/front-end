import { apiRequest } from './apiClient'

export interface MetricsFilters {
  from?: string
  to?: string
  classroomIds?: string[]
  teacherIds?: string[]
}

function buildQuery(filters: MetricsFilters): string {
  const search = new URLSearchParams()
  if (filters.from) search.set('from', filters.from)
  if (filters.to) search.set('to', filters.to)
  if (filters.classroomIds?.length) search.set('classroomIds', filters.classroomIds.join(','))
  if (filters.teacherIds?.length) search.set('teacherIds', filters.teacherIds.join(','))
  const query = search.toString()
  return query ? `?${query}` : ''
}

export interface RecordsByClassroomItem {
  classroomId: string
  classroomName: string
  count: number
}

export interface RecordsByTeacherItem {
  teacherId: string
  teacherName: string
  count: number
}

export interface RecordsByExperienceFieldItem {
  experienceField: string
  count: number
}

export type StudentsWithoutRecordsDays = 7 | 15 | 30

export interface StudentWithoutRecordsItem {
  studentId: string
  studentName: string
  classroomId: string
  classroomName: string
  lastRecordAt: string | null
}

export interface ClassroomWithoutRecordsCountItem {
  classroomId: string
  classroomName: string
  count: number
}

export interface AnnouncementConfirmationRateItem {
  classroomId: string
  classroomName: string
  confirmedCount: number
  eligibleCount: number
  rate: number | null
}

export async function fetchRecordsByClassroom(
  filters: MetricsFilters,
): Promise<RecordsByClassroomItem[]> {
  return apiRequest(`/metrics/records-by-classroom${buildQuery(filters)}`)
}

export async function fetchRecordsByTeacher(
  filters: MetricsFilters,
): Promise<RecordsByTeacherItem[]> {
  return apiRequest(`/metrics/records-by-teacher${buildQuery(filters)}`)
}

export async function fetchRecordsByExperienceField(
  filters: MetricsFilters,
): Promise<RecordsByExperienceFieldItem[]> {
  return apiRequest(`/metrics/records-by-experience-field${buildQuery(filters)}`)
}

export async function fetchStudentsWithoutRecords(
  filters: MetricsFilters & { days: StudentsWithoutRecordsDays },
): Promise<StudentWithoutRecordsItem[]> {
  const query = buildQuery(filters)
  const separator = query ? '&' : '?'
  return apiRequest(`/metrics/students-without-records${query}${separator}days=${filters.days}`)
}

export async function fetchAnnouncementConfirmationRate(
  filters: MetricsFilters,
): Promise<AnnouncementConfirmationRateItem[]> {
  return apiRequest(`/metrics/announcement-confirmation-rate${buildQuery(filters)}`)
}

// Mesmo endpoint de fetchStudentsWithoutRecords, mas chamado pelo Diretor:
// o backend força groupBy=classroom para esse papel (nunca identifica
// aluno), então a forma da resposta aqui é outra — tipo próprio para o
// call site não sugerir, por engano, que viriam nomes de aluno.
export async function fetchClassroomsWithoutRecords(
  filters: MetricsFilters & { days: StudentsWithoutRecordsDays },
): Promise<ClassroomWithoutRecordsCountItem[]> {
  const query = buildQuery(filters)
  const separator = query ? '&' : '?'
  return apiRequest(`/metrics/students-without-records${query}${separator}days=${filters.days}`)
}

export interface RecordsOverTimeItem {
  month: string
  count: number
}

export interface ClassroomActivityItem {
  classroomId: string
  classroomName: string
  count: number
  studentCount: number
  perCapita: number | null
  belowThreshold: boolean
}

export type ReportDeliveryGroupBy = 'teacher' | 'classroom'

export interface ReportDeliveryItem {
  key: string
  label: string
  delivered: number
  pending: number
  late: number
}

export async function fetchRecordsOverTime(
  filters: MetricsFilters,
): Promise<RecordsOverTimeItem[]> {
  return apiRequest(`/metrics/records-over-time${buildQuery(filters)}`)
}

export async function fetchClassroomActivity(
  filters: MetricsFilters & { threshold?: number },
): Promise<ClassroomActivityItem[]> {
  const query = buildQuery(filters)
  const separator = query ? '&' : '?'
  const threshold = filters.threshold != null ? `${separator}threshold=${filters.threshold}` : ''
  return apiRequest(`/metrics/classroom-activity${query}${threshold}`)
}

export async function fetchReportDelivery(
  reportCycleId: string,
  groupBy: ReportDeliveryGroupBy = 'teacher',
): Promise<ReportDeliveryItem[]> {
  return apiRequest(
    `/metrics/report-delivery?reportCycleId=${reportCycleId}&groupBy=${groupBy}`,
  )
}
