import { apiRequest, apiDownload, type ApiErrorDetail } from './apiClient'
import { triggerBrowserDownload } from '@/utils/download'
import type { CalendarEventCategory } from './calendarEventsService'

// Mesmo formato do contrato de erro do projeto (`details`) — mesma ideia já
// usada em ImportRowError de studentsService.ts.
export type ImportRowError = ApiErrorDetail

export interface ImportEventPreviewRow {
  startDate: string
  endDate: string
  category: CalendarEventCategory
  categoryLabel: string
  description: string | null
}

export interface SchoolCalendarImportPreview {
  events: ImportEventPreviewRow[]
  // Mesmo tipo + mesmas datas de um evento já cadastrado — não entram de
  // novo ao confirmar (reimportar o modelo nunca duplica).
  alreadyRegistered: ImportEventPreviewRow[]
  rowErrors: ImportRowError[]
}

// Lê e valida a planilha de feriados/recessos sem gravar nada — a pessoa
// revisa o resultado antes de decidir se confirma a importação (mesmo
// padrão de previewStudentImport). Etapas nunca entram aqui — são geridas
// só pelo Ciclo Letivo (/academic-years/:id).
export async function previewSchoolCalendarImport(
  file: File,
): Promise<SchoolCalendarImportPreview> {
  const formData = new FormData()
  formData.append('file', file)
  return apiRequest<SchoolCalendarImportPreview>('/school-calendar/import/preview', {
    method: 'POST',
    body: formData as unknown as Record<string, unknown>,
  })
}

export interface ConfirmSchoolCalendarImportInput {
  events: {
    startDate: string
    endDate: string
    category: CalendarEventCategory
    description?: string
  }[]
}

export interface SchoolCalendarImportConfirmResult {
  eventsImported: number
  eventsSkipped: number
}

// Único ponto que de fato grava — os eventos já revisados na
// pré-visualização. Reimportar sempre MESCLA: adiciona o que é novo, nunca
// apaga nem duplica o que já existia.
export async function confirmSchoolCalendarImport(
  input: ConfirmSchoolCalendarImportInput,
): Promise<SchoolCalendarImportConfirmResult> {
  return apiRequest<SchoolCalendarImportConfirmResult>('/school-calendar/import/confirm', {
    method: 'POST',
    body: input,
  })
}

// O modelo já vem com os feriados nacionais do ano preenchidos.
export async function downloadSchoolCalendarImportTemplate(year: number): Promise<void> {
  const blob = await apiDownload(`/school-calendar/import-template?year=${year}`)
  triggerBrowserDownload(blob, `modelo-feriados-recessos-${year}.xlsx`)
}

export interface NationalHolidayPreviewRow extends ImportEventPreviewRow {
  // Ponto facultativo (Carnaval, Corpus Christi): sugerido desmarcado.
  optional: boolean
}

// Aba "Feriados padrão": a lista fixa do ano, só para revisão — nada é
// gravado aqui. A confirmação é a mesma da planilha
// (confirmSchoolCalendarImport), só com os itens marcados.
export interface NationalHolidaysPreview {
  year: number
  availableYears: number[]
  events: NationalHolidayPreviewRow[]
  alreadyRegistered: NationalHolidayPreviewRow[]
  rowErrors: ImportRowError[]
}

export async function previewNationalHolidays(year: number): Promise<NationalHolidaysPreview> {
  return apiRequest<NationalHolidaysPreview>(`/school-calendar/national-holidays?year=${year}`)
}
