import { describe, expect, it } from 'vitest'
import { formatPeriodLabel, periodRange, shiftPeriod } from './contentPeriod'
import { toISODateOnly } from './calendarGrid'

const iso = (range: { from: Date; to: Date }) => [toISODateOnly(range.from), toISODateOnly(range.to)]

describe('content period', () => {
  it('takes the whole calendar month, from the 1st to the last day, whatever the day picked', () => {
    expect(iso(periodRange('month', new Date(2026, 9, 12)))).toEqual(['2026-10-01', '2026-10-31'])
    expect(iso(periodRange('month', new Date(2026, 10, 30)))).toEqual(['2026-11-01', '2026-11-30'])
    expect(iso(periodRange('month', new Date(2026, 1, 10)))).toEqual(['2026-02-01', '2026-02-28'])
    expect(iso(periodRange('month', new Date(2028, 1, 10)))).toEqual(['2028-02-01', '2028-02-29'])
  })

  it('moves a whole month at a time, across the year boundary', () => {
    const november = shiftPeriod('month', new Date(2026, 9, 12), 1)
    const december = shiftPeriod('month', november, 1)
    const january = shiftPeriod('month', december, 1)
    expect(iso(periodRange('month', december))).toEqual(['2026-12-01', '2026-12-31'])
    expect(iso(periodRange('month', january))).toEqual(['2027-01-01', '2027-01-31'])
    expect(iso(periodRange('month', shiftPeriod('month', new Date(2026, 9, 12), -1)))).toEqual([
      '2026-09-01',
      '2026-09-30',
    ])
  })

  it('names the month instead of showing a date range', () => {
    const { from, to } = periodRange('month', new Date(2026, 9, 12))
    expect(formatPeriodLabel('month', from, to)).toBe('Outubro de 2026')
  })

  it('keeps the week from Monday to Sunday', () => {
    expect(iso(periodRange('week', new Date(2026, 9, 14)))).toEqual(['2026-10-12', '2026-10-18'])
    expect(iso(periodRange('week', shiftPeriod('week', new Date(2026, 9, 14), 1)))).toEqual([
      '2026-10-19',
      '2026-10-25',
    ])
  })
})
