// Período do Conteúdo diário: semana e quinzena a partir da segunda-feira; mês é o do calendário.
export type Period = 'week' | 'fortnight' | 'month'

export const PERIOD_LABELS: Record<Period, string> = {
  week: 'Semana',
  fortnight: 'Quinzena',
  month: 'Mês',
}
const PERIOD_DAYS: Record<Exclude<Period, 'month'>, number> = {
  week: 7,
  fortnight: 15,
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}
function startOfDay(date: Date): Date {
  const next = new Date(date)
  next.setHours(0, 0, 0, 0)
  return next
}
export function startOfWeek(date: Date): Date {
  const next = startOfDay(date)
  next.setDate(next.getDate() - next.getDay() + 1) // segunda-feira
  return next
}

// Mês é o do calendário (1º ao último dia, 28 a 31); semana e quinzena contam a partir da segunda-feira.
export function periodRange(period: Period, anchor: Date): { from: Date; to: Date } {
  if (period === 'month') {
    return {
      from: new Date(anchor.getFullYear(), anchor.getMonth(), 1),
      to: new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0),
    }
  }
  const from = startOfWeek(anchor)
  return { from, to: addDays(from, PERIOD_DAYS[period] - 1) }
}

// Mês anda um mês inteiro (outubro → novembro); semana e quinzena andam o próprio tamanho.
export function shiftPeriod(period: Period, anchor: Date, direction: 1 | -1): Date {
  if (period === 'month') {
    return new Date(anchor.getFullYear(), anchor.getMonth() + direction, 1)
  }
  return addDays(periodRange(period, anchor).from, direction * PERIOD_DAYS[period])
}

export function formatPeriodLabel(period: Period, from: Date, to: Date): string {
  if (period === 'month') {
    const label = from.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
    return label.charAt(0).toUpperCase() + label.slice(1)
  }
  return formatRangeLabel(from, to)
}

function formatRangeLabel(from: Date, to: Date): string {
  const format = (date: Date) =>
    date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
  return `${format(from)} a ${format(to)}`
}
