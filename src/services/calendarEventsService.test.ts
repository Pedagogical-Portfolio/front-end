import { describe, it, expect } from 'vitest'
import {
  CALENDAR_EVENT_CATEGORY_BADGE_CLASSES,
  CALENDAR_EVENT_CATEGORY_DOT_CLASSES,
  CALENDAR_EVENT_CATEGORY_LABELS,
  CALENDAR_EVENT_CATEGORIES_IN_LEGEND_ORDER,
} from './calendarEventsService'

describe('calendar event category colors', () => {
  it('gives every category its own chip style and swatch', () => {
    const categories = Object.keys(CALENDAR_EVENT_CATEGORY_LABELS)
    const chips = categories.map((category) => CALENDAR_EVENT_CATEGORY_BADGE_CLASSES[category as never])
    const dots = categories.map((category) => CALENDAR_EVENT_CATEGORY_DOT_CLASSES[category as never])

    expect(new Set(chips).size).toBe(categories.length)
    expect(new Set(dots).size).toBe(categories.length)
  })

  it('lists every category exactly once in the legend', () => {
    expect([...CALENDAR_EVENT_CATEGORIES_IN_LEGEND_ORDER].sort()).toEqual(
      Object.keys(CALENDAR_EVENT_CATEGORY_LABELS).sort(),
    )
  })

  it('never puts white text on crayon-blue', () => {
    for (const classes of Object.values(CALENDAR_EVENT_CATEGORY_BADGE_CLASSES)) {
      expect(classes.includes('bg-crayon-blue') && classes.includes('text-white')).toBe(false)
    }
  })
})
