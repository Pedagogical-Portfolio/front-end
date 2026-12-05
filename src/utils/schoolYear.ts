// Mesmo fuso do backend: na noite de 31/12 o navegador de alguém fora do Brasil não muda o ano da escola.
export const SCHOOL_TIME_ZONE = 'America/Sao_Paulo'

// Cadastro novo de ano letivo e turma só no ano corrente (a regra vale no backend; aqui só guia o formulário).
export function currentSchoolYear(now: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat('en-US', { timeZone: SCHOOL_TIME_ZONE, year: 'numeric' }).format(now),
  )
}
