import type { IconType } from 'react-icons'
import {
  HiOutlineClipboardDocumentCheck,
  HiOutlineGift,
  HiOutlineMapPin,
  HiOutlineUserGroup,
} from 'react-icons/hi2'
import { apiRequest } from './apiClient'

export type CalendarEventCategory =
  | 'report_deadline'
  | 'school_party'
  | 'meeting'
  | 'important_date'

export type CalendarEventAudienceScope = 'school' | 'classrooms'

// 'manual' | 'reportCycle' | 'academicYearStart' | 'academicYearEnd' — só
// 'manual' é editável/excluível pela tela; os outros vêm de outra tela
// (Ciclo de Relatório / Ciclo Letivo) e são só leitura aqui.
export type CalendarEventSourceType =
  | 'manual'
  | 'reportCycle'
  | 'academicYearStart'
  | 'academicYearEnd'

export const CALENDAR_EVENT_CATEGORY_LABELS: Record<CalendarEventCategory, string> = {
  report_deadline: 'Prazo de relatório',
  school_party: 'Festa/evento escolar',
  meeting: 'Reunião',
  important_date: 'Data importante',
}

export const CALENDAR_EVENT_CATEGORY_ICONS: Record<CalendarEventCategory, IconType> = {
  report_deadline: HiOutlineClipboardDocumentCheck,
  school_party: HiOutlineGift,
  meeting: HiOutlineUserGroup,
  important_date: HiOutlineMapPin,
}

// Ponto sólido no quadrinho do dia — a mesma família "giz de cera" das
// categorias, deliberadamente fora do vocabulário de cor de status (nunca
// verde/dourado/bege/vermelho já usados para ativo/pendente/encerrado/
// destrutivo). Prazo de relatório reaproveita o dourado de propósito: aqui
// não é conflito de significado, um prazo de entrega É uma pendência.
export const CALENDAR_EVENT_CATEGORY_DOT_CLASSES: Record<CalendarEventCategory, string> = {
  report_deadline: 'bg-pencil-deep',
  school_party: 'bg-crayon-orange',
  meeting: 'bg-wood',
  important_date: 'bg-crayon-olive',
}

export const CALENDAR_EVENT_CATEGORY_BADGE_CLASSES: Record<CalendarEventCategory, string> = {
  report_deadline: 'bg-pencil-soft text-pencil-deep',
  school_party: 'bg-crayon-orange-bg text-crayon-orange',
  meeting: 'bg-wood-warm text-wood',
  important_date: 'bg-crayon-olive-bg text-crayon-olive',
}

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

// Visão do Responsável — só leitura.
export async function listMyCalendarEvents(
  from: string,
  to: string,
): Promise<CalendarEvent[]> {
  return apiRequest<CalendarEvent[]>(
    `/my-calendar-events?from=${from}&to=${to}`,
  )
}
