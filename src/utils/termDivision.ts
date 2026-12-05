import type { TermDivision } from '@/services/academicYearsService'

export const DEFAULT_TERM_DIVISION: TermDivision = 'term'

export const TERM_DIVISION_INFO: Record<
  TermDivision,
  {
    count: number
    optionLabel: string
    plural: string
    singular: string
    updatedMessage: string
    yearRedistributedMessage: string
    createdHint: string
    redistributedHint: string
  }
> = {
  term: {
    count: 3,
    optionLabel: 'Etapas (3 por ano)',
    plural: 'Etapas',
    singular: 'etapa',
    updatedMessage: 'Etapas atualizadas.',
    yearRedistributedMessage:
      'Ano letivo atualizado. As etapas ficaram fora do novo período e foram redistribuídas; confira em Etapas.',
    createdHint:
      'As 3 etapas são criadas automaticamente, dividindo o período em partes iguais. Dá para ajustar depois em Etapas.',
    redistributedHint:
      'Se alguma etapa ficar fora do novo período, as 3 são redistribuídas e os prazos de relatório e o calendário acompanham.',
  },
  bimester: {
    count: 4,
    optionLabel: 'Bimestres (4 por ano)',
    plural: 'Bimestres',
    singular: 'bimestre',
    updatedMessage: 'Bimestres atualizados.',
    yearRedistributedMessage:
      'Ano letivo atualizado. Os bimestres ficaram fora do novo período e foram redistribuídos; confira em Bimestres.',
    createdHint:
      'Os 4 bimestres são criados automaticamente, dividindo o período em partes iguais. Dá para ajustar depois em Bimestres.',
    redistributedHint:
      'Se algum bimestre ficar fora do novo período, os 4 são redistribuídos e os prazos de relatório e o calendário acompanham.',
  },
}

export const TERM_DIVISION_OPTIONS = (Object.keys(TERM_DIVISION_INFO) as TermDivision[]).map(
  (division) => ({ value: division, label: TERM_DIVISION_INFO[division].optionLabel }),
)

export function termDivisionOf(academicYear?: { termDivision?: TermDivision } | null): TermDivision {
  return academicYear?.termDivision ?? DEFAULT_TERM_DIVISION
}
