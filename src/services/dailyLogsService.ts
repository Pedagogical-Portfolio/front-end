import { apiRequest } from './apiClient'

export type DailyLogCategory = 'sleep' | 'feeding' | 'hygiene' | 'mood'
export type DailyLogAmountEaten = 'none' | 'little' | 'half' | 'most' | 'all'
export type DailyLogHygieneType = 'urine' | 'stool' | 'both' | 'dry'
export type DailyLogMood = 'content' | 'fussy' | 'sad' | 'sick'

export const DAILY_LOG_CATEGORY_LABELS: Record<DailyLogCategory, string> = {
  sleep: 'Sono',
  feeding: 'Alimentação',
  hygiene: 'Higiene',
  mood: 'Humor',
}

export const DAILY_LOG_AMOUNT_EATEN_LABELS: Record<DailyLogAmountEaten, string> = {
  none: 'Não comeu',
  little: 'Comeu pouco',
  half: 'Comeu metade',
  most: 'Comeu quase tudo',
  all: 'Comeu tudo',
}

export const DAILY_LOG_HYGIENE_TYPE_LABELS: Record<DailyLogHygieneType, string> = {
  urine: 'Xixi',
  stool: 'Cocô',
  both: 'Xixi e cocô',
  dry: 'Seca (troca preventiva)',
}

export const DAILY_LOG_MOOD_LABELS: Record<DailyLogMood, string> = {
  content: 'Contente',
  fussy: 'Manhoso(a)',
  sad: 'Triste',
  sick: 'Indisposto(a)',
}

export interface DailyLog {
  id: string
  schoolId: string
  studentId: string
  teacherId: string
  category: DailyLogCategory
  occurredAt: string
  sleepStartedAt: string | null
  sleepEndedAt: string | null
  mealLabel: string | null
  amountEaten: DailyLogAmountEaten | null
  hygieneType: DailyLogHygieneType | null
  mood: DailyLogMood | null
  notes: string | null
  offlineId: string | null
  status: 'active' | 'inactive'
  createdAt: string
}

export interface DailyLogBatchItemInput {
  studentId: string
  offlineId?: string
}

export interface CreateDailyLogBatchInput {
  classroomId: string
  category: DailyLogCategory
  occurredAt: string
  sleepStartedAt?: string
  sleepEndedAt?: string
  mealLabel?: string
  amountEaten?: DailyLogAmountEaten
  hygieneType?: DailyLogHygieneType
  mood?: DailyLogMood
  notes?: string
  items: DailyLogBatchItemInput[]
}

export interface UpdateDailyLogInput {
  occurredAt?: string
  sleepStartedAt?: string
  sleepEndedAt?: string
  mealLabel?: string
  amountEaten?: DailyLogAmountEaten
  hygieneType?: DailyLogHygieneType
  mood?: DailyLogMood
  notes?: string
}

export async function createDailyLogBatch(
  input: CreateDailyLogBatchInput,
): Promise<DailyLog[]> {
  return apiRequest<DailyLog[]>('/daily-logs/batch', {
    method: 'POST',
    body: input,
  })
}

// Tela "Diário" do Professor/Coordenador — sempre um recorte de um dia de
// uma turma.
export async function listDailyLogs(
  classroomId: string,
  date: string,
): Promise<DailyLog[]> {
  return apiRequest<DailyLog[]>(
    `/daily-logs?classroomId=${classroomId}&date=${date}`,
  )
}

export async function updateDailyLog(
  id: string,
  input: UpdateDailyLogInput,
): Promise<DailyLog> {
  return apiRequest<DailyLog>(`/daily-logs/${id}`, {
    method: 'PATCH',
    body: input,
  })
}

export async function toggleDailyLogStatus(
  id: string,
  status: 'active' | 'inactive',
): Promise<DailyLog> {
  return apiRequest<DailyLog>(`/daily-logs/${id}/status`, {
    method: 'PATCH',
    body: { status },
  })
}

// Visão do Responsável — só leitura, um filho por vez.
export async function listMyChildDailyLogs(
  studentId: string,
  date: string,
): Promise<DailyLog[]> {
  return apiRequest<DailyLog[]>(
    `/my-children/${studentId}/daily-logs?date=${date}`,
  )
}
