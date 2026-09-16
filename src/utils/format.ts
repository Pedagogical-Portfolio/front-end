// Formata uma data ISO ('YYYY-MM-DD' ou 'YYYY-MM-DDTHH:mm:ssZ') como
// 'DD/MM/YYYY' quebrando a string — evita o deslocamento de um dia que
// `new Date('YYYY-MM-DD')` causa ao interpretar como UTC meia-noite em fusos
// negativos (ex.: Brasil). Datas de nascimento/período não têm hora e não
// deveriam "andar".
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('T')[0].split('-')
  if (!year || !month || !day) return isoDate
  return `${day}/${month}/${year}`
}

export const formatDateOfBirth = formatDate

// Rótulo de período pro cabeçalho dos relatórios imprimíveis (portfólio
// individual e da turma toda) — mesmo filtro De/Até, mesmo texto.
export function formatPeriodLabel(from: string, to: string): string {
  if (!from && !to) return 'Todo o período'
  return `${from ? formatDate(from) : 'início'} a ${to ? formatDate(to) : 'hoje'}`
}
