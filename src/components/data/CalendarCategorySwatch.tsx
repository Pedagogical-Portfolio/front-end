import {
  CALENDAR_EVENT_CATEGORY_BADGE_CLASSES,
  CALENDAR_EVENT_CATEGORY_ICONS,
  type CalendarEventCategory,
} from '@/services/calendarEventsService'
import { cn } from '@/utils/cn'

export function CalendarCategorySwatch({
  category,
  size = 'md',
}: {
  category: CalendarEventCategory
  size?: 'sm' | 'md'
}) {
  const Icon = CALENDAR_EVENT_CATEGORY_ICONS[category]
  return (
    <span
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center rounded',
        size === 'sm' ? 'h-4 w-4' : 'h-5 w-5',
        CALENDAR_EVENT_CATEGORY_BADGE_CLASSES[category],
      )}
    >
      <Icon className={size === 'sm' ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
    </span>
  )
}
