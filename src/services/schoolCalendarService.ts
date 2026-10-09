import { apiRequest, apiDownload, type ApiErrorDetail } from './apiClient'
import { triggerBrowserDownload } from '@/utils/download'
import type { CalendarEventCategory } from './calendarEventsService'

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
  // Mesmo tipo + mesmas datas de evento já cadastrado: não entram de novo.
  alreadyRegistered: ImportEventPreviewRow[]
  rowErrors: ImportRowError[]
}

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

// Reimportar mescla: nunca apaga nem duplica.
export async function confirmSchoolCalendarImport(
  input: ConfirmSchoolCalendarImportInput,
): Promise<SchoolCalendarImportConfirmResult> {
  return apiRequest<SchoolCalendarImportConfirmResult>('/school-calendar/import/confirm', {
    method: 'POST',
    body: input,
  })
}

export async function downloadSchoolCalendarImportTemplate(year: number): Promise<void> {
  const blob = await apiDownload(`/school-calendar/import-template?year=${year}`)
  triggerBrowserDownload(blob, `modelo-feriados-recessos-${year}.xlsx`)
}

export interface NationalHolidayPreviewRow extends ImportEventPreviewRow {
  // Ponto facultativo (Carnaval, Corpus Christi): sugerido desmarcado.
  optional: boolean
}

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
