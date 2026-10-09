import { describe, it, expect } from 'vitest'
import { parseDateOnly, toISODateOnly } from './calendarGrid'

describe('parseDateOnly', () => {
  // Roda com TZ=America/Sao_Paulo (vite.config.ts) — é aqui que
  // `new Date('2026-10-03')` vira sexta 21h e o sábado "some".
  it('runs under the Brazilian time zone', () => {
    expect(new Date('2026-10-03').getDay()).toBe(5)
  })

  it('keeps the same calendar day as local midnight', () => {
    const date = parseDateOnly('2026-10-03')
    expect(date.getDay()).toBe(6)
    expect(toISODateOnly(date)).toBe('2026-10-03')
  })

  it('accepts the date prefix of a full ISO timestamp', () => {
    expect(toISODateOnly(parseDateOnly('2026-09-08T00:00:00.000Z'))).toBe('2026-09-08')
  })
})
