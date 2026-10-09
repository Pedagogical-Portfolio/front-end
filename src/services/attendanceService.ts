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

// Classificação do dia vinda do backend (AttendanceService#classifyDay) —
// fonte única de "este dia é letivo", a partir do calendário da escola
// (feriado/recesso/férias/sábado letivo) + fim de semana. A tela nunca
// recalcula isso sozinha.
export type DayKind = 'school' | 'extra_school_day' | 'weekend' | 'non_instructional'

export interface DayClassification {
  isSchoolDay: boolean
  kind: DayKind
  event: { title: string; category: CalendarEventCategory } | null
}

// 'partial' = chamada salva só para parte da turma ("incompleta");
// 'pending' = dia letivo passado sem nenhum registro.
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

// "Chamada do dia" (seção 3.1) — o backend já resolve quem tem matrícula
// ativa nesta data específica (activeStudentIds). Aluno sem registro salvo
// começa sem marcação nenhuma — nunca "Presente" por padrão.
export async function getDailyAttendance(
  classroomId: string,
  date: string,
): Promise<DailyAttendanceView> {
  return apiRequest<DailyAttendanceView>(
    `/attendance/daily?classroomId=${classroomId}&date=${date}`,
  )
}

// "Salvar chamada" — confirmação explícita, nunca autosave por clique.
// Envia só os alunos marcados: chamada parcial é permitida e o dia fica
// "incompleta" até todos terem registro.
export async function saveDailyAttendance(
  input: SaveAttendanceInput,
): Promise<DailyAttendanceView> {
  return apiRequest<DailyAttendanceView>('/attendance/daily', {
    method: 'POST',
    body: input,
  })
}

// "Mês inteiro" (seção 3.2).
export async function getMonthlyAttendance(
  classroomId: string,
  year: number,
  month: number,
): Promise<MonthlyAttendanceView> {
  return apiRequest<MonthlyAttendanceView>(
    `/attendance/monthly?classroomId=${classroomId}&year=${year}&month=${month}`,
  )
}

