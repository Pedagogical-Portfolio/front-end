import { apiRequest } from './apiClient'
import type { CalendarEventCategory } from './calendarEventsService'

export type AttendanceStatus = 'present' | 'absent' | 'absent_justified'

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: 'Presente',
  absent: 'Falta',
  absent_justified: 'Falta justificada',
}

export interface AttendanceRecord {
  id: string
  schoolId: string
  classroomId: string
  studentId: string
  date: string
  presenceStatus: AttendanceStatus
  justification: string | null
  confirmedAt: string | null
  recordedById: string
  status: 'active' | 'inactive'
  createdAt: string
}

// Vem pronta do backend (classifyDay); a tela nunca recalcula.
export type DayKind = 'school' | 'extra_school_day' | 'weekend' | 'non_instructional'

export interface DayClassification {
  isSchoolDay: boolean
  kind: DayKind
  event: { title: string; category: CalendarEventCategory } | null
}

// 'partial' = salva só para parte da turma; 'pending' = dia letivo passado sem registro.
export type DayAttendanceStatus = 'complete' | 'partial' | 'pending' | null

export interface MonthlyDayView extends DayClassification {
  date: string
  attendanceStatus: DayAttendanceStatus
}

export interface DailyAttendanceView {
  classroomId: string
  date: string
  confirmedAt: string | null
  activeStudentIds: string[]
  records: AttendanceRecord[]
  schoolDay: DayClassification
}

export interface AttendanceItemInput {
  studentId: string
  status: AttendanceStatus
  justification?: string
}

export interface SaveAttendanceInput {
  classroomId: string
  date: string
  items: AttendanceItemInput[]
}

export interface MonthlyAttendanceView {
  from: string
  to: string
  records: AttendanceRecord[]
  days: MonthlyDayView[]
}

export async function getDailyAttendance(
  classroomId: string,
  date: string,
): Promise<DailyAttendanceView> {
  return apiRequest<DailyAttendanceView>(
    `/attendance/daily?classroomId=${classroomId}&date=${date}`,
  )
}

export async function saveDailyAttendance(
  input: SaveAttendanceInput,
): Promise<DailyAttendanceView> {
  return apiRequest<DailyAttendanceView>('/attendance/daily', {
    method: 'POST',
    body: input,
  })
}

export async function getMonthlyAttendance(
  classroomId: string,
  year: number,
  month: number,
): Promise<MonthlyAttendanceView> {
  return apiRequest<MonthlyAttendanceView>(
    `/attendance/monthly?classroomId=${classroomId}&year=${year}&month=${month}`,
  )
}

