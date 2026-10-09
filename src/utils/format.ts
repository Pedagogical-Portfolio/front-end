// Quebra a string em vez de new Date(): evita o deslocamento de um dia em fuso negativo.
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('T')[0].split('-')
  if (!year || !month || !day) return isoDate
  return `${day}/${month}/${year}`
}

export const formatDateOfBirth = formatDate

export function formatPeriodLabel(from: string, to: string): string {
  if (!from && !to) return 'Todo o período'
  return `${from ? formatDate(from) : 'início'} a ${to ? formatDate(to) : 'hoje'}`
}
