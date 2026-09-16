import { describe, it, expect } from 'vitest'
import { listNationalHolidaysInRange, findHolidayOnDay } from './nationalHolidays'

describe('nationalHolidays', () => {
  it('lists only official public holidays, excluding optional/bank/observance dates', () => {
    const holidays = listNationalHolidaysInRange(new Date(2026, 0, 1), new Date(2026, 11, 31))
    const names = holidays.map((holiday) => holiday.name)

    expect(names).toContain('Ano Novo')
    expect(names).toContain('Dia da Independência')
    expect(names).toContain('Natal')
    // Carnaval e Corpus Christi são 'optional'/'bank' no Brasil, não
    // feriado nacional oficial — não deveriam aparecer.
    expect(names).not.toContain('Carnaval')
    expect(names).not.toContain('Corpo de Deus')
  })

  it('filters strictly by the given range', () => {
    const holidays = listNationalHolidaysInRange(new Date(2026, 8, 1), new Date(2026, 8, 30))
    expect(holidays.map((holiday) => holiday.date)).toEqual(['2026-09-07'])
  })

  it('returns holidays in chronological order across a year boundary', () => {
    const holidays = listNationalHolidaysInRange(new Date(2026, 11, 20), new Date(2027, 0, 5))
    const dates = holidays.map((holiday) => holiday.date)
    expect(dates).toEqual([...dates].sort())
    expect(dates).toContain('2026-12-25')
    expect(dates).toContain('2027-01-01')
  })

  it('findHolidayOnDay finds an exact date match and nothing else', () => {
    const holidays = listNationalHolidaysInRange(new Date(2026, 0, 1), new Date(2026, 11, 31))
    expect(findHolidayOnDay(holidays, '2026-09-07')?.name).toBe('Dia da Independência')
    expect(findHolidayOnDay(holidays, '2026-09-08')).toBeUndefined()
  })
})
