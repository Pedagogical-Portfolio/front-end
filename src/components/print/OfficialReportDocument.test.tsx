import { StrictMode } from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { OfficialReportDocument } from './OfficialReportDocument'
import type { StudentOfficialReport } from '@/services/assessmentsService'

function buildReport(): StudentOfficialReport {
  return {
    student: { id: 's-1', name: 'Maria Silva' },
    classroomName: 'Jardim II',
    teacherNames: ['Camila Rodrigues'],
    academicYear: 2026,
    terms: [
      { id: 't-1', ordinal: 1, label: '1ª Etapa', startDate: '', endDate: '' },
      { id: 't-2', ordinal: 2, label: '2ª Etapa', startDate: '', endDate: '' },
      { id: 't-3', ordinal: 3, label: '3ª Etapa', startDate: '', endDate: '' },
    ],
    fields: [
      {
        experienceField: 'O eu, o outro e o nós',
        actions: [{ id: 'a-1', experienceField: 'O eu, o outro e o nós', text: 'AÇÃO 1', displayOrder: 1 }],
      },
    ],
    situations: { 't-1:a-1': 'C' },
    network: {
      brandLine: null,
      headerLine1: null,
      headerLine2: null,
      headerLine3: null,
      footerLine: null,
      hasLogo: false,
    },
    schoolName: 'Escola Fictícia',
  }
}

describe('OfficialReportDocument — Não avaliado', () => {
  async function renderedText(report: StudentOfficialReport) {
    const { container } = render(<OfficialReportDocument report={report} />)
    await waitFor(() => {
      expect(container.querySelector('[aria-hidden="true"]')).not.toBeInTheDocument()
    })
    return container
  }

  it('shows "NA" apart from C, PC and NC, and adds its legend row', async () => {
    const container = await renderedText({
      ...buildReport(),
      situations: { 'a-1:t-1': 'NA' },
    })

    const cell = Array.from(container.querySelectorAll('td span')).find(
      (element) => element.textContent === 'NA',
    )
    expect(cell).toHaveClass('italic')
    expect(container.textContent).toContain('NA — Não avaliado')
  })

  it('leaves the legend as in the official model when there is no "Não avaliado"', async () => {
    const container = await renderedText(buildReport())

    expect(container.textContent).not.toContain('NA — Não avaliado')
    expect(container.textContent).toContain('NC — Não Consolidado')
  })
})

describe('OfficialReportDocument', () => {
  // Renderizado em <StrictMode>: sem ele o teste não pega a execução dupla dos efeitos.
  it('leaves the measuring pass and reports pages ready, instead of staying stuck forever', async () => {
    const onPagesReady = vi.fn()
    render(
      <StrictMode>
        <OfficialReportDocument report={buildReport()} onPagesReady={onPagesReady} />
      </StrictMode>,
    )

    await waitFor(() => expect(onPagesReady).toHaveBeenCalled())
    const pages = onPagesReady.mock.calls[0][0] as HTMLElement[]
    expect(pages.length).toBeGreaterThan(0)
  })

  it('renders the visible (non-hidden) document once pagination settles, under StrictMode', async () => {
    const { container } = render(
      <StrictMode>
        <OfficialReportDocument report={buildReport()} />
      </StrictMode>,
    )

    await waitFor(() => {
      const hiddenMeasuringPass = container.querySelector('[aria-hidden="true"]')
      expect(hiddenMeasuringPass).not.toBeInTheDocument()
    })
    expect(container.textContent).toContain('AÇÃO 1')
  })
})
