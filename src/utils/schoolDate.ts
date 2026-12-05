import { SCHOOL_TIME_ZONE } from './schoolYear'

// Data civil na escola (Brasília), em AAAA-MM-DD: independe do fuso do aparelho.
export function schoolToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: SCHOOL_TIME_ZONE }).format(now)
}

// O prazo é uma data (a tela mostra só o dia): vale até o fim desse dia, não até a meia-noite UTC dele,
// que no Brasil cai na noite anterior.
export function isPastDueDate(dueDate: string, now: Date = new Date()): boolean {
  return dueDate.slice(0, 10) < schoolToday(now)
}
