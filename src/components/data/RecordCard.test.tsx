import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { RecordCard } from './RecordCard'
import type { ObservedCompetency } from '@/services/pedagogicalRecordsService'

const COMPETENCY: ObservedCompetency = {
  pedagogicalRecordId: 'record-1',
  competencyId: 'competency-1',
  code: 'EI-CG-01',
  description: 'Demonstra autonomia ao se vestir.',
  experienceField: 'Corpo, gestos e movimentos',
  developmentLevel: 'developing',
}

const BASE_PROPS = {
  studentName: 'Ana Lima',
  description: 'Vestiu o casaco sozinha na saída.',
  recordType: 'evaluative' as const,
  isDevelopmentMilestone: false,
}

describe('RecordCard', () => {
  it('mostra o código da BNCC para o professor', () => {
    render(<RecordCard {...BASE_PROPS} competencies={[COMPETENCY]} />)

    expect(screen.getByText('EI-CG-01')).toBeInTheDocument()
    expect(screen.getByText('Corpo, gestos e movimentos')).toBeInTheDocument()
  })

  it('esconde o código e explica o nível para o responsável', () => {
    render(
      <RecordCard {...BASE_PROPS} competencies={[COMPETENCY]} audience="guardian" />,
    )

    expect(screen.queryByText('EI-CG-01')).not.toBeInTheDocument()
    expect(screen.getByText('Corpo, gestos e movimentos')).toBeInTheDocument()
    expect(screen.getByText('Em desenvolvimento')).toBeInTheDocument()
    expect(screen.getByText('já consegue, e vai ganhando autonomia')).toBeInTheDocument()
  })

  it('sinaliza competência sem nível em vez de omitir o selo', () => {
    render(
      <RecordCard
        {...BASE_PROPS}
        competencies={[{ ...COMPETENCY, developmentLevel: null }]}
        audience="guardian"
      />,
    )

    expect(screen.getByText('Ainda não avaliado')).toBeInTheDocument()
  })

  it('mostra o link de editar só quando editHref é passado', () => {
    const { rerender } = render(
      <MemoryRouter>
        <RecordCard {...BASE_PROPS} />
      </MemoryRouter>,
    )
    expect(screen.queryByRole('link', { name: /Editar/ })).not.toBeInTheDocument()

    rerender(
      <MemoryRouter>
        <RecordCard {...BASE_PROPS} editHref="/registros/record-1/editar" />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: /Editar/ })).toHaveAttribute(
      'href',
      '/registros/record-1/editar',
    )
  })
})
