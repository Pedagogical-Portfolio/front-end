import type { IconType } from 'react-icons'
import {
  HiOutlineAcademicCap,
  HiOutlineBuildingLibrary,
  HiOutlineClipboardDocumentCheck,
  HiOutlineClipboardDocumentList,
  HiOutlineFlag,
  HiOutlineGift,
  HiOutlineMapPin,
  HiOutlineMoon,
  HiOutlineSparkles,
  HiOutlineSun,
  HiOutlineUserGroup,
} from 'react-icons/hi2'
import { apiRequest } from './apiClient'

export type CalendarEventCategory =
  | 'report_deadline'
  | 'school_party'
  | 'meeting'
  | 'important_date'
  | 'school_break'
  | 'national_holiday'
  | 'municipal_holiday'
  | 'recess'
  | 'extra_school_day'
  | 'makeup_exam_period'
  | 'special_event'

// Espelha SCHOOL_CALENDAR_EXCEPTION_CATEGORIES do backend.
export const SCHOOL_CALENDAR_EXCEPTION_CATEGORIES: CalendarEventCategory[] = [
  'school_break',
  'national_holiday',
  'municipal_holiday',
  'recess',
  'extra_school_day',
  'makeup_exam_period',
  'special_event',
]

// Espelha NON_INSTRUCTIONAL_CATEGORIES/EXTRA_INSTRUCTIONAL_CATEGORIES do backend.
export const NON_INSTRUCTIONAL_CATEGORIES: CalendarEventCategory[] = [
  'school_break',
  'national_holiday',
  'municipal_holiday',
  'recess',
]
export const EXTRA_INSTRUCTIONAL_CATEGORIES: CalendarEventCategory[] = ['extra_school_day']

export type CalendarEventAudienceScope = 'school' | 'classrooms'

// Só 'manual' é editável; os outros vêm do Ciclo Letivo e são só leitura.
export type CalendarEventSourceType =
  | 'manual'
  | 'reportCycle'
  | 'academicYearStart'
  | 'academicYearEnd'
  | 'academicTermStart'
  | 'academicTermEnd'

export const CALENDAR_EVENT_CATEGORY_LABELS: Record<CalendarEventCategory, string> = {
  report_deadline: 'Prazo de relatório',
  school_party: 'Festa/evento escolar',
  meeting: 'Reunião',
  important_date: 'Data importante',
  school_break: 'Férias escolares',
  national_holiday: 'Feriado nacional',
  municipal_holiday: 'Feriado municipal',
  recess: 'Recesso',
  extra_school_day: 'Sábado letivo',
  makeup_exam_period: 'Recuperação final',
  special_event: 'Evento especial',
}

export const CALENDAR_EVENT_CATEGORY_ICONS: Record<CalendarEventCategory, IconType> = {
  report_deadline: HiOutlineClipboardDocumentCheck,
  school_party: HiOutlineGift,
  meeting: HiOutlineUserGroup,
  important_date: HiOutlineMapPin,
  school_break: HiOutlineSun,
  national_holiday: HiOutlineFlag,
  municipal_holiday: HiOutlineBuildingLibrary,
  recess: HiOutlineMoon,
  extra_school_day: HiOutlineAcademicCap,
  makeup_exam_period: HiOutlineClipboardDocumentList,
  special_event: HiOutlineSparkles,
}

// Cor forte por tipo, contraste >= 4,5:1; branco nunca sobre crayon-blue (4,2:1); sempre com ícone e legenda.
export const CALENDAR_EVENT_CATEGORY_BADGE_CLASSES: Record<CalendarEventCategory, string> = {
  national_holiday: 'border-soft border-crayon-red bg-crayon-red text-white',
  municipal_holiday: 'border-soft border-crayon-orange bg-crayon-orange text-white',
  recess: 'border-soft border-wood bg-wood text-white',
  school_break: 'border-soft border-chalkboard bg-chalkboard text-white',
  extra_school_day: 'border-soft border-crayon-olive bg-crayon-olive text-white',
  makeup_exam_period: 'border-soft border-slate-mid bg-slate-mid text-white',
  special_event: 'border-soft border-slate-dark bg-slate-dark text-white',
  report_deadline: 'border-soft border-pencil-deep bg-pencil text-slate-dark',
  important_date: 'border-soft border-chalkboard bg-white text-slate-dark',
  school_party: 'border-soft border-crayon-blue bg-white text-slate-dark',
  meeting: 'border-soft border-slate-mid bg-white text-slate-dark',
}

export const CALENDAR_EVENT_CATEGORY_DOT_CLASSES: Record<CalendarEventCategory, string> = {
  national_holiday: 'bg-crayon-red',
  municipal_holiday: 'bg-crayon-orange',
  recess: 'bg-wood',
  school_break: 'bg-chalkboard',
  extra_school_day: 'bg-crayon-olive',
  makeup_exam_period: 'bg-slate-mid',
  special_event: 'bg-slate-dark',
  report_deadline: 'bg-pencil',
  important_date: 'border-soft border-chalkboard bg-white',
  school_party: 'border-soft border-crayon-blue bg-white',
  meeting: 'border-soft border-slate-mid bg-white',
}

export const CALENDAR_EVENT_CATEGORIES_IN_LEGEND_ORDER: CalendarEventCategory[] = [
  'national_holiday',
  'municipal_holiday',
  'recess',
  'school_break',
  'extra_school_day',
  'makeup_exam_period',
  'special_event',
  'report_deadline',
  'important_date',
  'school_party',
  'meeting',
]

export interface CalendarEvent {
  id: string
  schoolId: string
  title: string
  description: string | null
  category: CalendarEventCategory
  startDate: string
  endDate: string
  audienceScope: CalendarEventAudienceScope
  classroomIds: string[]
  classroomNames: string[]
  visibleToTeachers: boolean
  visibleToGuardians: boolean
  sourceType: CalendarEventSourceType
  sourceId: string | null
  createdById: string
  status: 'active' | 'inactive'
  createdAt: string
}

export interface CreateCalendarEventInput {
  title: string
  description?: string
  category: CalendarEventCategory
  startDate: string
  endDate: string
  audienceScope: CalendarEventAudienceScope
  classroomIds?: string[]
  visibleToTeachers?: boolean
  visibleToGuardians?: boolean
}

export type UpdateCalendarEventInput = Partial<CreateCalendarEventInput>

export async function listCalendarEvents(
  from: string,
  to: string,
): Promise<CalendarEvent[]> {
  return apiRequest<CalendarEvent[]>(
    `/calendar-events?from=${from}&to=${to}`,
  )
}

export async function fetchCalendarEvent(id: string): Promise<CalendarEvent> {
  return apiRequest<CalendarEvent>(`/calendar-events/${id}`)
}

export async function createCalendarEvent(
  input: CreateCalendarEventInput,
): Promise<CalendarEvent> {
  return apiRequest<CalendarEvent>('/calendar-events', {
    method: 'POST',
    body: input,
  })
}

export async function updateCalendarEvent(
  id: string,
  input: UpdateCalendarEventInput,
): Promise<CalendarEvent> {
  return apiRequest<CalendarEvent>(`/calendar-events/${id}`, {
    method: 'PATCH',
    body: input,
  })
}

export async function toggleCalendarEventStatus(
  id: string,
  status: 'active' | 'inactive',
): Promise<CalendarEvent> {
  return apiRequest<CalendarEvent>(`/calendar-events/${id}/status`, {
    method: 'PATCH',
    body: { status },
  })
}

export async function listMyCalendarEvents(
  from: string,
  to: string,
): Promise<CalendarEvent[]> {
  return apiRequest<CalendarEvent[]>(
    `/my-calendar-events?from=${from}&to=${to}`,
  )
}
