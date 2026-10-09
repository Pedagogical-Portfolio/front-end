import type { DayAttendanceStatus, MonthlyDayView } from '@/services/attendanceService'
import {
  CALENDAR_EVENT_CATEGORY_BADGE_CLASSES,
  type CalendarEventCategory,
} from '@/services/calendarEventsService'

const STATUS_LABELS: Record<Exclude<DayAttendanceStatus, null>, string> = {
  complete: 'chamada completa',
  partial: 'chamada incompleta',
  pending: 'chamada pendente',
}

export function describeDay(day: MonthlyDayView): string {
  const parts: string[] = []
  if (day.kind === 'weekend') parts.push('Fim de semana')
  if (day.kind === 'non_instructional' && day.event) parts.push(day.event.title)
  if (day.kind === 'extra_school_day') parts.push(day.event?.title ?? 'Sábado letivo')
  if (day.attendanceStatus) parts.push(STATUS_LABELS[day.attendanceStatus])
  return parts.join(' · ')
}

export function attendanceDayClasses(day: {
  kind: 'school' | 'extra_school_day' | 'weekend' | 'non_instructional'
  event: { category: CalendarEventCategory } | null
}): { classes: string; isColored: boolean } {
  if (day.event && (day.kind === 'non_instructional' || day.kind === 'extra_school_day')) {
    return { classes: CALENDAR_EVENT_CATEGORY_BADGE_CLASSES[day.event.category], isColored: true }
  }
  if (day.kind === 'weekend') {
    return { classes: 'border-soft border-chalk-dust bg-chalk text-slate-mid', isColored: false }
  }
  return { classes: 'border-soft border-chalk-dust bg-white text-slate-dark', isColored: false }
}
