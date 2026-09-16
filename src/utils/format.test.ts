import { describe, it, expect } from 'vitest'
import { formatPeriodLabel } from './format'

describe('formatPeriodLabel', () => {
  it('returns "Todo o período" when neither date is set', () => {
    expect(formatPeriodLabel('', '')).toBe('Todo o período')
  })

  it('formats both dates when both are set', () => {
    expect(formatPeriodLabel('2026-01-10', '2026-02-20')).toBe('10/01/2026 a 20/02/2026')
  })

  it('falls back to "início" when only the end date is set', () => {
    expect(formatPeriodLabel('', '2026-02-20')).toBe('início a 20/02/2026')
  })

  it('falls back to "hoje" when only the start date is set', () => {
    expect(formatPeriodLabel('2026-01-10', '')).toBe('10/01/2026 a hoje')
  })
})
