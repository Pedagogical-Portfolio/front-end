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

describe('OfficialReportDocument', () => {
  // Regressão original: dois useLayoutEffect competiam no mesmo commit — o
  // efeito "resetar ao trocar de aluno" disparava também na MONTAGEM (todo
  // efeito roda ao menos uma vez, não importa a dependência) e sobrescrevia
  // de volta pra null o resultado que o efeito de medição acabara de
  // calcular. O documento ficava preso pra sempre na passagem de medição
  // (invisível de propósito) e "Baixar PDF" não tinha nenhuma página pra
  // exportar. Renderizado dentro de <StrictMode>, igual ao app de verdade
  // (ver main.tsx) — a 1ª correção (uma flag booleana "já passou da
  // primeira vez") continuava quebrada sob StrictMode, que roda todo
  // useLayoutEffect DUAS vezes de propósito em desenvolvimento; a flag já
  // estaria "passada" na 2ª chamada mesmo sem `report` ter mudado de fato.
  // Um teste sem <StrictMode> não pega essa classe de bug.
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
