export interface CalendarGridDay {
  date: Date
  isCurrentMonth: boolean
  isToday: boolean
}

// Sempre 6 semanas: a grade não muda de altura entre meses.
const GRID_CELL_COUNT = 42

export function buildMonthGrid(year: number, month: number): CalendarGridDay[] {
  const firstOfMonth = new Date(year, month, 1)
  const startWeekday = firstOfMonth.getDay()
  const gridStart = new Date(year, month, 1 - startWeekday)

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const days: CalendarGridDay[] = []
  for (let i = 0; i < GRID_CELL_COUNT; i += 1) {
    const date = new Date(gridStart)
    date.setDate(gridStart.getDate() + i)
    days.push({
      date,
      isCurrentMonth: date.getMonth() === month,
      isToday: date.getTime() === today.getTime(),
    })
  }
  return days
}

// Meia-noite LOCAL: new Date('AAAA-MM-DD') é UTC, que no Brasil ainda é o dia anterior.
export function parseDateOnly(iso: string): Date {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function toISODateOnly(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function eventTouchesDay(
  startIso: string,
  endIso: string,
  day: Date,
): boolean {
  const dayOnly = toISODateOnly(day)
  const startOnly = startIso.split('T')[0]
  const endOnly = endIso.split('T')[0]
  return dayOnly >= startOnly && dayOnly <= endOnly
}

export const MONTH_LABELS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

export const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
